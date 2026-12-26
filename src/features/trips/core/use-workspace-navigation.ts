import { useState } from "react";
import type { TripSummary, Workspace } from "@/types/trip";
import { daysPerPage, tripDayNumber, tripDays } from "../trip-days";
import type { CardEditorOrigin, ScheduleFocus, WorkspaceTab } from "../workspace-types";
import { useWorkspaceFocus } from "./use-workspace-focus";

function periodKey(trip?: TripSummary) {
  return `${trip?.startDate}/${trip?.endDate}`;
}

function pageForDay(trip: TripSummary, day: number) {
  return { period: periodKey(trip), index: Math.floor((day - 1) / daysPerPage) };
}

function editorReturn(workspace: Workspace | undefined, origin: CardEditorOrigin | null) {
  if (!origin?.scheduledDate || !workspace) return { page: null, focus: null };
  const { trip, cards } = workspace;
  const period = tripDays(trip);
  const day = period ? tripDayNumber(period, origin.scheduledDate) : null;
  const card = cards.find(({ id }) => id === origin.cardId);
  const date = day === null ? trip.startDate : origin.scheduledDate;
  return {
    page: day === null ? null : pageForDay(trip, day),
    focus: card?.scheduledDate === origin.scheduledDate ? { cardId: card.id } : date ? { date } : null,
  };
}

export function useWorkspaceNavigation(
  workspace: Workspace | undefined, origin: CardEditorOrigin | null, desktop: boolean, flowOpen: boolean,
) {
  const [initial] = useState(() => editorReturn(workspace, origin));
  const [tab, setTab] = useState<WorkspaceTab>(() => origin?.scheduledDate ? "schedule" : "notes");
  const [page, setPage] = useState(initial.page);
  const [focusTarget, setFocusTarget] = useState<ScheduleFocus | null>(initial.focus);
  const focus = useWorkspaceFocus(desktop, tab, setTab, flowOpen);
  const period = periodKey(workspace?.trip);

  function showCard(cardId: string, trip: TripSummary, day: number | null) {
    if (day !== null) setPage(pageForDay(trip, day));
    setTab("schedule");
    setFocusTarget({ cardId });
  }

  return {
    ...focus, setTab, showCard, setFocusTarget,
    schedule: {
      page: page?.period === period ? page.index : 0,
      focusTarget,
      onPageChange: (index: number) => setPage({ period, index }),
    },
  };
}
