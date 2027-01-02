import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { TripDates, TripPeriod, TripSettingsPatch, TripSummary, Workspace } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import type { TripDeletionResult } from "../data/trip-deletion-result";
import { WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import { PeriodChangeConfirmation } from "../presentation/period-change-confirmation";
import paperLayout from "../presentation/paper-trip-layout.module.css";
import { TripDeleteDialog } from "../presentation/trip-delete-dialog";
import { TripPeriodPicker } from "../presentation/trip-period-picker";
import { TripSettingsView } from "../presentation/trip-settings-view";
import { LogoutButton } from "./logout-button";
import { matchesChanges, submitTripChanges } from "./trip-changes";
import { useTripDeletion } from "./use-trip-deletion";

type Review = { dates: TripDates; count: number };
type Notice =
  | { kind: "error" | "missing"; message: string; signIn?: boolean }
  | { kind: "verify"; message: string; attempted: boolean; signIn: boolean }
  | { kind: "conflict"; message: string; latest: Workspace };

function tripPeriod({ startDate, endDate }: TripSummary): TripPeriod | null {
  return startDate && endDate ? { startDate, endDate } : null;
}

export function TripSettings({ initial, hasQuickDraft, onClose, onSignedOut, onDeleteExit }: {
  initial: Workspace;
  hasQuickDraft: boolean;
  onClose: (saved: boolean) => void;
  onSignedOut: () => void;
  onDeleteExit: (result: TripDeletionResult) => void;
}) {
  const client = useQueryClient();
  const [base, setBase] = useState(initial);
  const { trip, version } = base;
  const [title, setTitle] = useState(trip.title);
  const [destination, setDestination] = useState(trip.destination ?? "");
  const [period, setPeriod] = useState(() => tripPeriod(trip));
  const [choosing, setChoosing] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const leaving = useRef(false);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const deletion = useTripDeletion(trip.id, inFlight, (result) => {
    leaving.current = true;
    onDeleteExit(result);
  });
  const deletionOpen = deletion.state !== null;
  const { busy: deletionBusy, dismiss: dismissDeletion } = deletion;
  const dates: TripDates = period ?? { startDate: null, endDate: null };
  const periodChanged = dates.startDate !== trip.startDate || dates.endDate !== trip.endDate;
  const changes: TripSettingsPatch = periodChanged ? { ...dates } : {};
  if (title.trim() !== trip.title) changes.title = title.trim();
  if ((destination.trim() || null) !== trip.destination) changes.destination = destination.trim() || null;
  const dirty = Object.keys(changes).length > 0;
  const locked = busy || notice?.kind === "verify" || notice?.kind === "missing";
  const canSave = dirty && Boolean(title.trim()) && !locked && !deletionOpen && notice?.kind !== "conflict";

  function finish(saved: boolean) {
    leaving.current = true;
    if (window.history.state?.tripSettings) window.history.back();
    onClose(saved);
  }

  function requestLeave() {
    if (inFlight.current) return;
    if (dirty) leaveDialog.current?.showModal();
    else finish(false);
  }

  const handleBack = useEffectEvent((event: PopStateEvent) => {
    if (leaving.current || event.state?.tripSettings) return;
    if (!dirty && !inFlight.current && !choosing && !review && !deletionOpen) {
      onClose(false);
      return;
    }
    window.history.pushState({ ...event.state, tripSettings: true }, "");
    if (inFlight.current) return;
    if (deletionOpen) dismissDeletion();
    else if (choosing) setChoosing(false);
    else if (review) setReview(null);
    else if (!leaveDialog.current?.open) leaveDialog.current?.showModal();
  });

  useEffect(() => {
    function back(event: PopStateEvent) { handleBack(event); }
    window.addEventListener("popstate", back, true);
    return () => window.removeEventListener("popstate", back, true);
  }, []);

  useEffect(() => {
    if (!dirty && !busy && !deletionBusy) return;
    function unload(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [busy, deletionBusy, dirty]);

  async function verify(attempted: boolean) {
    try {
      const latest = await reloadWorkspace(client, trip.id);
      if (attempted && matchesChanges(latest.trip, changes)) {
        finish(true);
      } else if (latest.version !== version) {
        setNotice({ kind: "conflict", latest, message: "여행 정보가 변경됐습니다. 최신 내용을 확인해 주세요." });
      } else {
        setNotice({ kind: "error", message: "저장되지 않았습니다. 다시 저장해 주세요." });
      }
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 404) {
        setNotice({ kind: "missing", message: "여행을 찾을 수 없습니다." });
        return;
      }
      setNotice({ kind: "verify", attempted, signIn: status === 401,
        message: status === 401 ? signInMessage : attempted
          ? "저장 여부를 확인하지 못했습니다. 입력한 내용은 유지됩니다."
          : "최신 여행 정보를 불러오지 못했습니다. 입력한 내용은 유지됩니다." });
    }
  }

  async function submit() {
    if (inFlight.current || (!canSave && notice?.kind !== "verify")) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (notice?.kind === "verify") {
        await verify(notice.attempted);
        return;
      }
      setNotice(null);
      const result = await submitTripChanges(client, trip.id, version, changes, review?.count);
      if (result.kind === "confirm") {
        setReview({ dates, count: result.count });
        return;
      }
      setReview(null);
      if (result.kind === "saved") finish(true);
      else if (result.kind === "error") {
        if (result.status === 404) setNotice({ kind: "missing", message: "여행을 찾을 수 없습니다." });
        else if (result.status === 401) setNotice({ kind: "error", message: signInMessage, signIn: true });
        else setNotice({ kind: "error", message: "여행 설정을 저장하지 못했습니다. 입력을 확인하고 다시 시도해 주세요." });
      } else await verify(result.kind === "unknown");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function acceptLatest() {
    if (notice?.kind !== "conflict") return;
    const { latest } = notice;
    if (changes.title === undefined) setTitle(latest.trip.title);
    if (changes.destination === undefined) setDestination(latest.trip.destination ?? "");
    if (!periodChanged) setPeriod(tripPeriod(latest.trip));
    setBase(latest);
    setNotice(null);
  }

  function logout(dateDraft = false) {
    if ((notice && "signIn" in notice && notice.signIn) ||
      (deletion.state && "signIn" in deletion.state && deletion.state.signIn)) return null;

    return (
      <LogoutButton disabled={busy || deletionBusy}
        buttonClassName={paperLayout.logoutButton}
        hasDraft={dirty || hasQuickDraft || dateDraft}
        onPendingChange={(pending) => { inFlight.current = pending; setBusy(pending); }}
        onSignedOut={() => { leaving.current = true; onSignedOut(); }} />
    );
  }

  if (choosing) {
    return (
      <TripPeriodPicker appearance="paper"
        period={period} backLabel="여행 설정" headingLabel="여행 기간 변경" allowClear={false} disabled={busy}
        renderLogout={logout} onCancel={() => setChoosing(false)}
        onConfirm={(next) => { setPeriod(next); setChoosing(false); }} />
    );
  }

  return (
    <>
      <TripSettingsView
        savedTitle={trip.title} title={title} destination={destination} period={period}
        disabled={locked} busy={busy} canSave={canSave} logout={logout()}
        leaveDialog={leaveDialog}
        onTitle={setTitle} onDestination={setDestination} onChoose={() => setChoosing(true)}
        onClear={() => setPeriod(null)} onSave={submit} onBack={requestLeave} onDiscard={() => finish(false)}
        message={notice?.message} signIn={notice && "signIn" in notice ? notice.signIn : false}
        latest={notice?.kind === "conflict" ? notice.latest.trip : undefined} onReview={acceptLatest}
        onVerify={notice?.kind === "verify" ? submit : undefined}
        deleteDisabled={locked || review !== null} onDelete={deletion.open}
      />
      {deletion.state && (
        <TripDeleteDialog state={deletion.state} hasDraft={dirty || hasQuickDraft}
          onCancel={dismissDeletion} onConfirm={deletion.confirm} onRetry={deletion.retry} onExit={deletion.exitUnavailable} />
      )}
      {review && (
        <PeriodChangeConfirmation previous={trip} period={review.dates} count={review.count} busy={busy}
          confirmLabel="변경사항 저장" onCancel={() => setReview(null)} onConfirm={submit} />
      )}
    </>
  );
}
