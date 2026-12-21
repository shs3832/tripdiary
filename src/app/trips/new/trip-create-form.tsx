"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { LogoutButton } from "@/features/trips/core/logout-button";
import { TripPeriodPicker } from "@/features/trips/presentation/trip-period-picker";
import tripStyles from "@/features/trips/presentation/trip-page.module.css";
import { formatTripPeriod } from "@/features/trips/trip-summary";
import styles from "@/features/trips/presentation/trip-form.module.css";
import type { TripPeriod } from "@/types/trip";

type FieldErrors = Partial<Record<"title" | "destination" | "startDate" | "endDate", string>>;
type Submission =
  | { status: "idle" | "pending" }
  | { status: "error"; kind: "input" | "retry" | "login" | "check"; message: string; fields?: FieldErrors; lockEdits?: boolean };

const retryWindow = 24 * 60 * 60 * 1000;

function readFieldErrors(value: unknown): FieldErrors {
  if (!value || typeof value !== "object") return {};

  const fields = value as Record<string, unknown>;
  return {
    title: typeof fields.title === "string" ? fields.title : undefined,
    destination: typeof fields.destination === "string" ? fields.destination : undefined,
    startDate: typeof fields.startDate === "string" ? fields.startDate : undefined,
    endDate: typeof fields.endDate === "string" ? fields.endDate : undefined,
  };
}

export function TripCreateForm() {
  const [session, setSession] = useState<"loading" | "ready" | "error">("loading");
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [period, setPeriod] = useState<TripPeriod | null>(null);
  const [isChoosingPeriod, setIsChoosingPeriod] = useState(false);
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const lastRequest = useRef<{ key: string; body: string; sentAt: number; uncertain: boolean } | null>(null);
  const submitting = useRef(false);
  const leaving = useRef(false);
  const dateButton = useRef<HTMLButtonElement>(null);
  const restoreDateFocus = useRef(false);
  const isPending = submission.status === "pending";
  const error = submission.status === "error" ? submission : null;
  const isDirty = Boolean(title.trim() || destination.trim() || period);
  const periodError = error?.fields?.startDate || error?.fields?.endDate;

  useEffect(() => {
    const controller = new AbortController();

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/get-session", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Could not check session");

        const result = await response.json() as { session?: unknown; user?: unknown } | null;
        if (controller.signal.aborted) return;
        if (result === null) {
          window.location.replace("/login");
          return;
        }
        if (!result?.session || !result.user) throw new Error("Unexpected session response");
        setSession("ready");
      } catch {
        if (!controller.signal.aborted) setSession("error");
      }
    }

    void checkSession();
    return () => controller.abort();
  }, [sessionAttempt]);

  useEffect(() => {
    if (!isDirty && !isPending) return;

    function confirmUnload(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = true;
    }

    window.addEventListener("beforeunload", confirmUnload);
    return () => window.removeEventListener("beforeunload", confirmUnload);
  }, [isDirty, isPending]);

  useEffect(() => {
    if (!isChoosingPeriod && restoreDateFocus.current) {
      dateButton.current?.focus();
      restoreDateFocus.current = false;
    }
  }, [isChoosingPeriod]);

  function closePeriodPicker() {
    restoreDateFocus.current = true;
    setIsChoosingPeriod(false);
  }

  function clearInputError() {
    if (error?.kind === "input") setSubmission({ status: "idle" });
  }

  async function createTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !title.trim() || error?.kind === "check") return;

    const body = JSON.stringify({
      title: title.trim(),
      ...(destination.trim() ? { destination: destination.trim() } : {}),
      ...period,
    });
    let request = lastRequest.current;
    if (!request || request.body !== body) {
      request = { key: crypto.randomUUID(), body, sentAt: Date.now(), uncertain: false };
      lastRequest.current = request;
    } else if (Date.now() - request.sentAt >= retryWindow) {
      setSubmission({ status: "error", kind: "check", message: "내 여행에서 저장 여부를 확인해 주세요." });
      return;
    }

    submitting.current = true;
    setSubmission({ status: "pending" });
    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": request.key },
        body: request.body,
        signal: AbortSignal.timeout(15_000),
      });

      if (response.status === 201) {
        const result = await response.json() as { data?: { id?: unknown } };
        if (typeof result?.data?.id !== "string" || !result.data.id) {
          throw new Error("Unexpected create trip response");
        }
        leaving.current = true;
        window.location.replace(`/trips/${encodeURIComponent(result.data.id)}`);
        return;
      }

      if (response.status === 401) {
        setSubmission({
          status: "error", kind: "login", message: "로그인 세션이 만료됐어요. 새 탭에서 로그인한 뒤 다시 시도해 주세요.",
          lockEdits: request.uncertain,
        });
        return;
      }

      if (response.status === 409) {
        setSubmission({
          status: "error", kind: "check", message: "이미 처리된 요청인지 내 여행에서 확인해 주세요.",
        });
        return;
      }

      if (response.status === 400 || response.status === 403) {
        const result = await response.json().catch(() => null) as { fieldErrors?: unknown } | null;
        lastRequest.current = null;
        setSubmission({
          status: "error",
          kind: "input",
          message: response.status === 400 ? "입력한 내용을 확인해 주세요." : "현재 주소에서 여행을 만들 수 없어요.",
          fields: readFieldErrors(result?.fieldErrors),
        });
        return;
      }

      throw new Error("Could not confirm trip creation");
    } catch {
      request.uncertain = true;
      setSubmission({
        status: "error", kind: "retry", message: "저장 결과를 확인하지 못했어요. 같은 내용으로 다시 시도해 주세요.",
      });
    } finally {
      if (!leaving.current) submitting.current = false;
    }
  }

  if (isChoosingPeriod) {
    return (
      <TripPeriodPicker
        period={period}
        onCancel={closePeriodPicker}
        onConfirm={(nextPeriod) => {
          setPeriod(nextPeriod);
          clearInputError();
          closePeriodPicker();
        }}
      />
    );
  }

  return (
    <main className={`${tripStyles.page} ${styles.page}`}>
      <div className={styles.content}>
        <header className={`${tripStyles.header} ${tripStyles.actionHeader}`}>
          <Link
            href="/trips"
            className={tripStyles.back}
            aria-disabled={isPending}
            onNavigate={(event) => {
              if (submitting.current) {
                event.preventDefault();
              } else if (isDirty && !window.confirm("입력한 내용을 저장하지 않고 내 여행으로 돌아갈까요?")) {
                event.preventDefault();
              }
            }}
          >
            <span className={tripStyles.backIcon} aria-hidden="true" /> 내 여행
          </Link>
          {session === "ready" && (
            <LogoutButton
              disabled={isPending}
              confirmSignOut={() => !isDirty || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")}
              onSignedOut={() => { leaving.current = true; }}
            />
          )}
        </header>
        <h1>새 여행 만들기</h1>
        <p className={styles.intro}>여행 이름만 있어도 시작할 수 있어요.</p>

        {session === "loading" && <p className={styles.form} role="status">로그인 상태를 확인하는 중…</p>}
        {session === "error" && (
          <div className={styles.form}>
            <p role="alert">로그인 상태를 확인하지 못했어요.</p>
            <button type="button" className={tripStyles.retry} onClick={() => {
              setSession("loading");
              setSessionAttempt((attempt) => attempt + 1);
            }}>다시 시도</button>
          </div>
        )}
        {session === "ready" && (
          <form className={styles.form} onSubmit={createTrip} aria-busy={isPending}>
            <fieldset className={styles.fields}
              disabled={isPending || error?.kind === "retry" || error?.kind === "check" || error?.lockEdits}>
              <div className={styles.field}>
                <label htmlFor="trip-title">여행 이름 <span aria-hidden="true">*</span></label>
                <input id="trip-title" name="title" required value={title} placeholder="예: 제주 여행"
                  aria-invalid={Boolean(error?.fields?.title)}
                  aria-describedby={error?.fields?.title ? "title-error" : undefined}
                  onChange={(event) => { setTitle(event.target.value); clearInputError(); }} />
                {error?.fields?.title && <p id="title-error" className={styles.error}>{error.fields.title}</p>}
              </div>
              <div className={styles.field}>
                <label htmlFor="trip-destination">여행지 (선택)</label>
                <input id="trip-destination" name="destination" value={destination} placeholder="예: 제주도"
                  aria-invalid={Boolean(error?.fields?.destination)}
                  aria-describedby={error?.fields?.destination ? "destination-error" : undefined}
                  onChange={(event) => { setDestination(event.target.value); clearInputError(); }} />
                {error?.fields?.destination && <p id="destination-error" className={styles.error}>{error.fields.destination}</p>}
              </div>
              <div className={styles.field}>
                <p id="trip-period-label" className={styles.label}>여행 날짜 (선택)</p>
                <button type="button" className={styles.dateButton} ref={dateButton}
                  aria-labelledby="trip-period-label trip-period-value"
                  aria-describedby={periodError ? "period-hint period-error" : "period-hint"}
                  onClick={() => setIsChoosingPeriod(true)}>
                  <span className={styles.calendarIcon} aria-hidden="true" />
                  <span id="trip-period-value" className={period ? styles.selectedPeriod : undefined}>
                    {period ? formatTripPeriod(period.startDate, period.endDate) : "날짜 선택 또는 나중에 정하기"}
                  </span>
                  <span className={styles.chevronIcon} aria-hidden="true" />
                </button>
                <p id="period-hint" className={styles.hint}>날짜를 정하기 전에도 여행 노트를 작성할 수 있어요.</p>
                {periodError && <p id="period-error" className={styles.error}>{periodError}</p>}
              </div>
            </fieldset>
            {error && <p className={styles.error} role="alert">{error.message}</p>}
            {error?.kind === "login" && <a className={styles.loginLink} href="/login" target="_blank" rel="noopener">로그인 화면 열기</a>}
            <button type="submit" className={styles.primary} disabled={!title.trim() || isPending || error?.kind === "check"}>
              {isPending ? "만드는 중…" : error?.kind === "retry" ? "다시 시도" : "여행 만들기"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
