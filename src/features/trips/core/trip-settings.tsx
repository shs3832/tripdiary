import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { TripDates, TripPeriod, TripSettingsPatch, TripSummary, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { previewTripPeriod, saveTripSettings, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { PeriodChangeConfirmation } from "../presentation/period-change-confirmation";
import { TripPeriodPicker } from "../presentation/trip-period-picker";
import { TripSettingsView } from "../presentation/trip-settings-view";
import { LogoutButton } from "./logout-button";

type Review = { dates: TripDates; count: number };
type Notice =
  | { kind: "error" | "missing"; message: string; signIn?: boolean }
  | { kind: "verify"; message: string; attempted: boolean; signIn: boolean }
  | { kind: "conflict"; message: string; latest: Workspace };

function tripPeriod({ startDate, endDate }: TripSummary): TripPeriod | null {
  return startDate && endDate ? { startDate, endDate } : null;
}

function matches(trip: TripSummary, changes: TripSettingsPatch) {
  return (changes.title === undefined || changes.title === trip.title) &&
    (changes.destination === undefined || changes.destination === trip.destination) &&
    (changes.startDate === undefined || (changes.startDate === trip.startDate && changes.endDate === trip.endDate));
}

export function TripSettings({ initial, hasQuickDraft, onClose, onSignedOut }: {
  initial: Workspace;
  hasQuickDraft: boolean;
  onClose: (saved: boolean) => void;
  onSignedOut: () => void;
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
  const dates: TripDates = period ?? { startDate: null, endDate: null };
  const periodChanged = dates.startDate !== trip.startDate || dates.endDate !== trip.endDate;
  const changes: TripSettingsPatch = periodChanged ? { ...dates } : {};
  if (title.trim() !== trip.title) changes.title = title.trim();
  if ((destination.trim() || null) !== trip.destination) changes.destination = destination.trim() || null;
  const dirty = Object.keys(changes).length > 0;
  const locked = busy || notice?.kind === "verify" || notice?.kind === "missing";
  const canSave = dirty && Boolean(title.trim()) && !locked && notice?.kind !== "conflict";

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

  useEffect(() => {
    function back() {
      if (leaving.current || window.history.state?.tripSettings) return;
      if (!dirty && !inFlight.current && !choosing) {
        onClose(false);
        return;
      }
      window.history.pushState({ ...window.history.state, tripSettings: true }, "");
      if (inFlight.current) return;
      if (choosing) setChoosing(false);
      else if (review) setReview(null);
      else if (!leaveDialog.current?.open) leaveDialog.current?.showModal();
    }
    function unload(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("popstate", back);
    if (dirty || busy) window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("beforeunload", unload);
    };
  }, [busy, choosing, dirty, onClose, review]);

  async function verify(attempted: boolean) {
    try {
      const latest = await reloadWorkspace(client, trip.id);
      if (attempted && matches(latest.trip, changes)) {
        finish(true);
      } else if (latest.version !== version) {
        setNotice({ kind: "conflict", latest, message: "여행 정보가 바뀌었어요. 최신 내용을 확인해 주세요." });
      } else {
        setNotice({ kind: "error", message: "변경사항이 반영되지 않았어요. 다시 저장해 주세요." });
      }
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 404) {
        setNotice({ kind: "missing", message: "여행을 찾을 수 없어요." });
        return;
      }
      setNotice({ kind: "verify", attempted, signIn: status === 401,
        message: status === 401 ? signInMessage : "최신 여행 정보를 확인하지 못했어요. 입력은 유지했어요." });
    }
  }

  async function submit() {
    if (inFlight.current || (!canSave && notice?.kind !== "verify")) return;
    inFlight.current = true;
    setBusy(true);
    let attempted = false;
    try {
      if (notice?.kind === "verify") {
        await verify(notice.attempted);
        return;
      }
      setNotice(null);
      if (periodChanged && !review) {
        const preview = await previewTripPeriod(trip.id, dates);
        if (preview.version !== version) {
          await verify(false);
          return;
        }
        if (preview.unassignmentCount > 0) {
          setReview({ dates, count: preview.unassignmentCount });
          return;
        }
      }
      const { queryKey } = workspaceQuery(trip.id);
      await client.cancelQueries({ queryKey, exact: true });
      attempted = true;
      const updated = await saveTripSettings(trip.id, changes, version, review?.count);
      if (!matches(updated.trip, changes)) {
        setReview(null);
        await verify(true);
        return;
      }
      client.setQueryData(queryKey, updated);
      finish(true);
    } catch (error) {
      setReview(null);
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 409) await verify(false);
      else if (status === 404) setNotice({ kind: "missing", message: "여행을 찾을 수 없어요." });
      else if (status === 401) setNotice({ kind: "error", message: signInMessage, signIn: true });
      else if (!attempted || status === 400 || status === 403) {
        setNotice({ kind: "error", message: "여행 설정을 저장하지 못했어요. 입력을 확인하고 다시 시도해 주세요." });
      } else await verify(true);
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
    return (
      <LogoutButton disabled={busy}
        confirmSignOut={() => !(dirty || hasQuickDraft || dateDraft) || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")}
        onPendingChange={(pending) => { inFlight.current = pending; setBusy(pending); }}
        onSignedOut={() => { leaving.current = true; onSignedOut(); }} />
    );
  }

  if (choosing) {
    return (
      <TripPeriodPicker period={period} backLabel="여행 설정" allowClear={false} disabled={busy}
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
      />
      {review && (
        <PeriodChangeConfirmation period={review.dates} count={review.count} busy={busy}
          confirmLabel="변경사항 저장" onCancel={() => setReview(null)} onConfirm={submit} />
      )}
    </>
  );
}
