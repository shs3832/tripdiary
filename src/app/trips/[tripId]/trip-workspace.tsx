"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { LogoutButton } from "../logout-button";
import styles from "../page.module.css";
import { formatTripPeriod } from "../trip-summary";
import noteStyles from "./trip-workspace.module.css";
import { PlacementDialog } from "./placement-dialog";
import { tripDays } from "./trip-days";
import { TripSchedule } from "./trip-schedule";
import scheduleStyles from "./trip-schedule.module.css";
import { useWorkspaceUi } from "./workspace-provider";
import { reloadWorkspace, requestTimeout, signInMessage, type TripCard, workspacePath, workspaceQuery, WorkspaceRequestError } from "./workspace-query";

type Submission =
  | { status: "idle" | "saving" | "refreshing" | "added" }
  | { status: "retry-save" | "retry-refresh"; message: string; signIn?: boolean; lockEdits?: boolean }
  | { status: "input-error" | "blocked"; message: string; fieldError?: boolean };

const retryWindow = 24 * 60 * 60 * 1000;
type WorkspaceTab = "notes" | "schedule";

function CardActions({ title, onPlace }: { title: string; onPlace: (trigger: HTMLElement) => void }) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  return (
    <details
      className={scheduleStyles.cardActions}
      ref={details}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          summary.current?.focus();
        }
      }}
    >
      <summary aria-label={`${title} 카드 메뉴`} ref={summary}>
        <span aria-hidden="true"><i /><i /><i /></span>
      </summary>
      <button type="button" onClick={() => {
        if (details.current) details.current.open = false;
        if (summary.current) {
          summary.current.focus();
          onPlace(summary.current);
        }
      }}>일정에 배치</button>
    </details>
  );
}

export function TripWorkspace({ tripId }: { tripId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const [missing, setMissing] = useState(false);
  const title = useWorkspaceUi((state) => state.quickTitle);
  const setTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const setEditorFromNotes = useWorkspaceUi((state) => state.setEditorFromNotes);
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const [tab, setTab] = useState<WorkspaceTab>("notes");
  const [placement, setPlacement] = useState<TripCard | null>(null);
  const [placementToast, setPlacementToast] = useState<number | null>(null);
  const [needsTripPeriod, setNeedsTripPeriod] = useState(false);
  const notesTab = useRef<HTMLButtonElement>(null);
  const scheduleTab = useRef<HTMLButtonElement>(null);
  const placementTrigger = useRef<HTMLElement | null>(null);
  const pendingRequest = useRef<{ key: string; body: string; startedAt: number } | null>(null);
  const inFlight = useRef(false);

  const canSubmit = submission.status === "idle" || submission.status === "added" ||
    submission.status === "input-error" || submission.status === "retry-save";
  const error = "message" in submission ? submission : null;
  const hasTitleError = submission.status === "input-error" && submission.fieldError;
  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  const workspace = missing || responseStatus === 404 ? null : query.data;
  const notes = workspace?.cards.filter((card) => card.scheduledDate === null) ?? [];
  const canOpenEditor = submission.status !== "saving" && submission.status !== "refreshing" &&
    !(submission.status === "retry-save" && submission.lockEdits);
  const canPlace = canOpenEditor && submission.status !== "retry-refresh";

  useEffect(() => {
    if (!query.data && responseStatus === 401) window.location.replace("/login");
  }, [query.data, responseStatus]);

  useEffect(() => {
    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted && !inFlight.current) {
        void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
          if (error instanceof WorkspaceRequestError && error.status === 401) window.location.replace("/login");
        });
      }
    }

    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [queryClient, tripId]);

  useEffect(() => {
    if (submission.status !== "added") return;
    const timer = window.setTimeout(() => setSubmission({ status: "idle" }), 4000);
    return () => window.clearTimeout(timer);
  }, [submission.status]);

  useEffect(() => {
    if (placementToast === null) return;
    notesTab.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setPlacementToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [placementToast]);

  function switchView(event: KeyboardEvent<HTMLButtonElement>) {
    let next: WorkspaceTab;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = tab === "notes" ? "schedule" : "notes";
    else if (event.key === "Home") next = "notes";
    else if (event.key === "End") next = "schedule";
    else return;
    event.preventDefault();
    setTab(next);
    (next === "notes" ? notesTab : scheduleTab).current?.focus();
  }

  function openPlacement(card: TripCard, trigger: HTMLElement) {
    if (!workspace || !canPlace || inFlight.current) return;
    if (!tripDays(workspace.trip)) {
      setNeedsTripPeriod(true);
      return;
    }
    placementTrigger.current = trigger;
    setNeedsTripPeriod(false);
    setPlacementToast(null);
    setPlacement(card);
  }

  function closePlacement() {
    setPlacement(null);
    const trigger = placementTrigger.current;
    placementTrigger.current = null;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else notesTab.current?.focus({ preventScroll: true });
  }

  async function refreshAfterSave() {
    setSubmission({ status: "refreshing" });
    try {
      await reloadWorkspace(queryClient, tripId);
      setSubmission({ status: "added" });
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setSubmission({ status: "retry-refresh", signIn: true, message: "카드를 저장했어요. " + signInMessage });
      } else {
        setSubmission({ status: "retry-refresh", message: "카드는 저장했지만 목록을 불러오지 못했어요." });
      }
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
    if (inFlight.current || placement || !canSubmit || !trimmedTitle) return;

    const previousRequest = pendingRequest.current;
    if (previousRequest && Date.now() - previousRequest.startedAt >= retryWindow) {
      setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 카드가 추가됐는지 확인해 주세요." });
      return;
    }
    const request = previousRequest ?? {
      key: crypto.randomUUID(), body: JSON.stringify({ title: trimmedTitle }), startedAt: Date.now(),
    };

    inFlight.current = true;
    setPlacementToast(null);
    setSubmission({ status: "saving" });
    try {
      const response = await fetch(`/api${workspacePath(tripId)}/cards`, {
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
        setMissing(true);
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
          {workspace && <LogoutButton onSignedOut={() => { setTitle(""); queryClient.clear(); }} />}
        </header>
        <h1>{workspace?.trip.title ?? "여행 노트"}</h1>
        {!workspace && query.isFetching && <p className={styles.message} role="status">여행을 불러오는 중…</p>}
        {(missing || responseStatus === 404) && <p className={styles.message} role="alert">여행을 찾을 수 없어요.</p>}
        {!workspace && !missing && responseStatus !== 401 && responseStatus !== 404 && query.isError && !query.isFetching && (
          <div className={styles.message}>
            <p role="alert">여행을 불러오지 못했어요.</p>
            <button type="button" className={styles.retry} onClick={() => void query.refetch()}>다시 시도</button>
          </div>
        )}
        {workspace && (
          <>
            <p className={styles.tripDetails}>
              {workspace.trip.destination && <>{workspace.trip.destination} · </>}
              {formatTripPeriod(workspace.trip.startDate, workspace.trip.endDate)}
            </p>
            <div role="tablist" aria-label="여행 작업공간" className={scheduleStyles.tabs}>
              <button type="button" role="tab" id="notes-tab" ref={notesTab} aria-controls="notes-panel"
                aria-selected={tab === "notes"} tabIndex={tab === "notes" ? 0 : -1}
                onKeyDown={switchView} onClick={() => setTab("notes")}>여행 노트</button>
              <button type="button" role="tab" id="schedule-tab" ref={scheduleTab} aria-controls="schedule-panel"
                aria-selected={tab === "schedule"} tabIndex={tab === "schedule" ? 0 : -1}
                onKeyDown={switchView} onClick={() => setTab("schedule")}>일정</button>
            </div>
            <section className={noteStyles.notes} id="notes-panel" role="tabpanel" aria-labelledby="notes-tab" hidden={tab !== "notes"}>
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
                <span>{notes.length}개</span>
              </div>
              {needsTripPeriod && !tripDays(workspace.trip) && (
                <p className={scheduleStyles.periodNotice} role="alert">일정에 배치하려면 여행 기간을 먼저 정해 주세요.</p>
              )}
              {notes.length ? (
                <ul className={`${styles.list} ${noteStyles.list}`}>
                  {notes.map((note) => (
                    <li className={`${styles.card} ${noteStyles.card} ${scheduleStyles.note}`} key={note.id}>
                      {canOpenEditor ? (
                        <Link
                          className={noteStyles.cardLink}
                          href={`${workspacePath(tripId)}/cards/${encodeURIComponent(note.id)}/edit`}
                          onNavigate={() => setEditorFromNotes(note.id)}
                        >
                          {note.title}
                        </Link>
                      ) : <span className={noteStyles.cardLink}>{note.title}</span>}
                      {canPlace && <CardActions title={note.title} onPlace={(trigger) => openPlacement(note, trigger)} />}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className={noteStyles.empty}>
                  <strong>아직 미배정 노트가 없어요</strong>
                  <p>위 입력창에서 첫 카드를 추가해 보세요.</p>
                </div>
              )}
            </section>
            <section id="schedule-panel" role="tabpanel" aria-labelledby="schedule-tab" hidden={tab !== "schedule"}>
              <TripSchedule workspace={workspace} />
            </section>
            <div role="status" className={placementToast !== null
              ? `${noteStyles.toast} ${scheduleStyles.placementToast}`
              : submission.status === "added" ? noteStyles.toast : undefined}>
              {placementToast !== null ? `DAY ${placementToast}에 배치했어요.` :
                submission.status === "added" ? "카드를 추가했어요." : null}
            </div>
            {placement && (
              <PlacementDialog
                key={placement.id}
                card={placement}
                workspace={workspace}
                onClose={closePlacement}
                onPlaced={(dayNumber) => {
                  setPlacement(null);
                  setPlacementToast(dayNumber);
                  setTab("notes");
                  placementTrigger.current = null;
                }}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
