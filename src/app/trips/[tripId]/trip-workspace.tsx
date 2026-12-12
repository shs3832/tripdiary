"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { LogoutButton } from "../logout-button";
import styles from "../page.module.css";
import { formatTripPeriod, isTripSummary, type TripSummary } from "../trip-summary";
import noteStyles from "./trip-workspace.module.css";

type Note = { id: string; title: string; scheduledDate: string | null };
type ReadyWorkspace = { status: "ready"; trip: TripSummary; notes: Note[] };
type WorkspaceState = { status: "loading" | "error" | "missing" } | ReadyWorkspace;
type Submission =
  | { status: "idle" | "saving" | "refreshing" | "added" }
  | { status: "retry-save" | "retry-refresh"; message: string; signIn?: boolean; lockEdits?: boolean }
  | { status: "input-error" | "blocked"; message: string; fieldError?: boolean };

const requestTimeout = 15_000;
const retryWindow = 24 * 60 * 60 * 1000;
const signInMessage = "로그인 세션이 만료됐어요. 새 탭에서 로그인한 뒤 다시 시도해 주세요.";

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const note = value as Partial<Note>;
  return typeof note.id === "string" && typeof note.title === "string" &&
    (note.scheduledDate === null || typeof note.scheduledDate === "string");
}

async function readWorkspace(tripId: string, signal: AbortSignal): Promise<
  ReadyWorkspace | { status: "unauthenticated" } | { status: "missing" }
> {
  const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
    cache: "no-store", signal,
  });
  if (response.status === 401) return { status: "unauthenticated" };
  if (response.status === 404) return { status: "missing" };
  if (!response.ok) throw new Error("Could not load workspace");

  const { data } = await response.json() as { data?: { trip?: unknown; cards?: unknown } };
  if (!isTripSummary(data?.trip) || data.trip.id !== tripId ||
      !Array.isArray(data.cards) || !data.cards.every(isNote)) {
    throw new Error("Unexpected workspace response");
  }
  return { status: "ready", trip: data.trip, notes: data.cards.filter((card) => card.scheduledDate === null) };
}

export function TripWorkspace({ tripId }: { tripId: string }) {
  const [state, setState] = useState<WorkspaceState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [title, setTitle] = useState("");
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const pendingRequest = useRef<{ key: string; body: string; startedAt: number } | null>(null);
  const inFlight = useRef(false);

  const canSubmit = submission.status === "idle" || submission.status === "added" ||
    submission.status === "input-error" || submission.status === "retry-save";
  const error = "message" in submission ? submission : null;
  const hasTitleError = submission.status === "input-error" && submission.fieldError;

  useEffect(() => {
    const controller = new AbortController();

    function reload() {
      setState({ status: "loading" });
      setAttempt((previous) => previous + 1);
    }

    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted && !inFlight.current) reload();
    }

    async function loadWorkspace() {
      try {
        const workspace = await readWorkspace(tripId, controller.signal);
        if (controller.signal.aborted) return;
        if (workspace.status === "unauthenticated") {
          window.location.replace("/login");
          return;
        }
        setState(workspace);
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    void loadWorkspace();
    window.addEventListener("pageshow", refreshAfterBack);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", refreshAfterBack);
    };
  }, [attempt, tripId]);

  useEffect(() => {
    if (submission.status !== "added") return;
    const timer = window.setTimeout(() => setSubmission({ status: "idle" }), 4000);
    return () => window.clearTimeout(timer);
  }, [submission.status]);

  async function refreshAfterSave() {
    setSubmission({ status: "refreshing" });
    try {
      const workspace = await readWorkspace(tripId, AbortSignal.timeout(requestTimeout));
      if (workspace.status === "unauthenticated") {
        setSubmission({ status: "retry-refresh", signIn: true, message: "카드를 저장했어요. " + signInMessage });
        return;
      }
      setState(workspace);
      setSubmission({ status: workspace.status === "ready" ? "added" : "idle" });
    } catch {
      setSubmission({ status: "retry-refresh", message: "카드는 저장했지만 목록을 불러오지 못했어요." });
    }
  }

  async function retryRefresh() {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await refreshAfterSave();
    } finally {
      inFlight.current = false;
    }
  }

  async function addCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (inFlight.current || !canSubmit || !trimmedTitle) return;

    const previousRequest = pendingRequest.current;
    if (previousRequest && Date.now() - previousRequest.startedAt >= retryWindow) {
      setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 카드가 추가됐는지 확인해 주세요." });
      return;
    }
    const request = previousRequest ?? {
      key: crypto.randomUUID(), body: JSON.stringify({ title: trimmedTitle }), startedAt: Date.now(),
    };

    inFlight.current = true;
    setSubmission({ status: "saving" });
    try {
      const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": request.key },
        body: request.body,
        signal: AbortSignal.timeout(requestTimeout),
      });
      if (response.status === 201) {
        pendingRequest.current = null;
        setTitle("");
        await refreshAfterSave();
        return;
      }
      if (response.status === 401) {
        setSubmission({ status: "retry-save", signIn: true, message: signInMessage, lockEdits: Boolean(previousRequest) });
        return;
      }
      if (response.status === 404) {
        setState({ status: "missing" });
        return;
      }
      if (response.status === 409) {
        setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 카드가 추가됐는지 확인해 주세요." });
        return;
      }
      if (response.status === 400 || response.status === 403) {
        const result = await response.json().catch(() => null) as { fieldErrors?: { title?: unknown } } | null;
        const fieldError = result?.fieldErrors?.title;
        let message = response.status === 400 ? "입력한 내용을 확인해 주세요." : "현재 주소에서 카드를 추가할 수 없어요.";
        if (typeof fieldError === "string") message = fieldError;
        if (previousRequest) {
          setSubmission({ status: "retry-save", message, lockEdits: true });
        } else {
          setSubmission({ status: "input-error", message, fieldError: typeof fieldError === "string" });
        }
        return;
      }
      throw new Error("Could not confirm card creation");
    } catch {
      pendingRequest.current = request;
      setSubmission({
        status: "retry-save",
        message: "저장 결과를 확인하지 못했어요. 같은 내용으로 다시 시도해 주세요.",
        lockEdits: true,
      });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <Link href="/trips" className={styles.backToTrips}>← 내 여행</Link>
          {state.status === "ready" && <LogoutButton />}
        </header>
        <h1>{state.status === "ready" ? state.trip.title : "여행 노트"}</h1>
        {state.status === "loading" && <p className={styles.message} role="status">여행을 불러오는 중…</p>}
        {state.status === "missing" && <p className={styles.message} role="alert">여행을 찾을 수 없어요.</p>}
        {state.status === "error" && (
          <div className={styles.message}>
            <p role="alert">여행을 불러오지 못했어요.</p>
            <button type="button" className={styles.retry} onClick={() => {
              setState({ status: "loading" });
              setAttempt((previous) => previous + 1);
            }}>다시 시도</button>
          </div>
        )}
        {state.status === "ready" && (
          <>
            <p className={styles.tripDetails}>
              {state.trip.destination && <>{state.trip.destination} · </>}
              {formatTripPeriod(state.trip.startDate, state.trip.endDate)}
            </p>
            <section className={noteStyles.notes} aria-labelledby="trip-notes-title">
              <h2 id="trip-notes-title" className={noteStyles.heading}>여행 노트</h2>
              <form className={noteStyles.form} onSubmit={addCard}>
                <label htmlFor="note-title">이번 여행에서 하고 싶은 것은?</label>
                <textarea
                  id="note-title"
                  value={title}
                  placeholder="하고 싶은 것을 적어보세요"
                  aria-describedby={hasTitleError ? "note-title-hint note-error" : "note-title-hint"}
                  aria-invalid={hasTitleError || undefined}
                  readOnly={!canSubmit || (submission.status === "retry-save" && submission.lockEdits)}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (submission.status === "input-error") setSubmission({ status: "idle" });
                  }}
                />
                {submission.status === "retry-refresh" ? (
                  <button type="button" className={noteStyles.addButton} onClick={retryRefresh}>목록 다시 불러오기</button>
                ) : (
                  <button type="submit" className={noteStyles.addButton} disabled={!canSubmit || !title.trim()}>
                    {submission.status === "saving" ? "추가하는 중…" :
                      submission.status === "refreshing" ? "목록을 불러오는 중…" :
                      submission.status === "retry-save" ? "다시 시도" : "추가"}
                  </button>
                )}
                <p id="note-title-hint" className={noteStyles.hint}>입력한 내용은 카드 제목으로 저장돼요.</p>
                {error && (
                  <div className={noteStyles.error}>
                    <p id="note-error" role="alert">{error.message}</p>
                    {"signIn" in error && error.signIn && (
                      <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
                    )}
                  </div>
                )}
              </form>
              <div className={noteStyles.listHeading}>
                <h3>미배정 노트</h3>
                <span>{state.notes.length}개</span>
              </div>
              {state.notes.length ? (
                <ul className={`${styles.list} ${noteStyles.list}`}>
                  {state.notes.map((note) => (
                    <li className={`${styles.card} ${noteStyles.card}`} key={note.id}>{note.title}</li>
                  ))}
                </ul>
              ) : (
                <div className={noteStyles.empty}>
                  <strong>아직 미배정 노트가 없어요</strong>
                  <p>위 입력창에서 첫 카드를 추가해 보세요.</p>
                </div>
              )}
              <div role="status" className={submission.status === "added" ? noteStyles.toast : undefined}>
                {submission.status === "added" && "카드를 추가했어요."}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
