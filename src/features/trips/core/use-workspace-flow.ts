import { useState } from "react";
import type { TripCard, TripPeriod, Workspace } from "@/types/trip";
import { tripDayNumber, tripDays } from "../trip-days";
import type { CardEditorOrigin } from "../workspace-types";
import { useWorkspaceNavigation } from "./use-workspace-navigation";

type PeriodEntry = { from: "schedule"; initialPeriod?: TripPeriod } | { from: "card"; cardId: string };

type WorkspaceFlow =
  | { step: "delete"; card: TripCard; version: string }
  | { step: "settings"; initial: Workspace }
  | { step: "period"; entry: PeriodEntry; version: string }
  | { step: "date"; card: TripCard; workspace: Workspace };

export function placementMessage(day: number, firstPlacement: boolean, verified: boolean) {
  if (verified) return `DAY ${day}로 이동한 노트를 확인했습니다.`;
  return firstPlacement ? `DAY ${day} 일정에 추가했습니다.` : `DAY ${day}로 날짜를 변경했습니다.`;
}

export function useWorkspaceFlow(
  workspace: Workspace | undefined, desktop: boolean, origin: CardEditorOrigin | null,
  notify: (message: string | null, visible?: boolean) => void,
) {
  const [flow, setFlow] = useState<WorkspaceFlow | null>(null);
  const [placementNotice, setPlacementNotice] = useState<string | null>(null);
  const navigation = useWorkspaceNavigation(workspace, origin, desktop, flow !== null);

  function open(next: WorkspaceFlow, trigger: HTMLElement) {
    navigation.rememberTrigger(trigger);
    notify(null);
    if (next.step === "date" || next.step === "period") setPlacementNotice(null);
    if (next.step === "delete" || next.step === "date" || (next.step === "period" && next.entry.from === "card")) {
      navigation.setFocusTarget(null);
    }
    if (next.step === "delete") window.history.pushState({ ...window.history.state, cardMenuDelete: true }, "");
    if (next.step === "settings") window.history.pushState({ ...window.history.state, tripSettings: true }, "");
    setFlow(next);
  }

  function openPlacement(card: TripCard, trigger: HTMLElement) {
    if (!workspace) return;
    if (tripDays(workspace.trip)) open({ step: "date", card, workspace }, trigger);
    else if (card.scheduledDate === null) {
      open({ step: "period", entry: { from: "card", cardId: card.id }, version: workspace.version }, trigger);
    }
  }

  function openSchedulePeriod(trigger: HTMLElement) {
    if (!workspace) return;
    const { startDate, endDate } = workspace.trip;
    const initialPeriod = startDate && endDate ? { startDate, endDate } : undefined;
    open({ step: "period", entry: { from: "schedule", initialPeriod }, version: workspace.version }, trigger);
  }

  function close(focus: "trigger" | "panel" | null = "trigger") {
    navigation.restoreAfterClose(focus);
    setFlow(null);
  }

  function finishDeletion(verified: boolean) {
    if (flow?.step !== "delete") return;
    notify(verified ? "노트가 삭제된 것을 확인했습니다." : "노트를 삭제했습니다.", verified);
    if (flow.card.scheduledDate) {
      navigation.setFocusTarget({ date: flow.card.scheduledDate });
      close(null);
    } else close("panel");
  }

  function finishPeriodSetup(latest: Workspace) {
    if (flow?.step !== "period") return;
    const { entry } = flow;
    if (entry.from === "schedule") {
      if (desktop) navigation.setTab("schedule");
      close("panel");
      return;
    }
    const card = latest.cards.find((card) => card.id === entry.cardId && card.scheduledDate === null);
    if (!card || !tripDays(latest.trip)) {
      setPlacementNotice("노트 또는 여행 기간이 변경됐습니다. 여행 노트에서 다시 확인해 주세요.");
      close();
      return;
    }
    setFlow({ step: "date", card, workspace: latest });
  }

  function finishPlacement(date: string, latest: Workspace, verified: boolean) {
    if (flow?.step !== "date") return;
    const latestPeriod = tripDays(latest.trip);
    const dayNumber = latestPeriod ? tripDayNumber(latestPeriod, date) : null;
    if (dayNumber === null) return;

    const firstPlacement = flow.card.scheduledDate === null;
    const message = placementMessage(dayNumber, firstPlacement, verified);
    if (firstPlacement && !desktop) {
      navigation.setTab("notes");
      notify(message, true);
      close("panel");
      return;
    }

    navigation.showCard(flow.card.id, latest.trip, dayNumber);
    notify(message, verified);
    close(null);
  }

  return { flow, navigation, placementNotice, open, openPlacement, openSchedulePeriod,
    close, finishDeletion, finishPlacement, finishPeriodSetup };
}
