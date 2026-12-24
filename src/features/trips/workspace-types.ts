import type { TripCard } from "@/types/trip";

export type WorkspaceTab = "notes" | "schedule";
export type ScheduleFocus = { cardId: string } | { date: string };
export type CardEditorOrigin = { cardId: string; scheduledDate: string | null };

export type QuickCardSubmission =
  | { status: "idle" | "saving" | "refreshing" | "added" }
  | { status: "retry-save" | "retry-refresh"; message: string; signIn?: boolean; lockEdits?: boolean }
  | { status: "input-error" | "blocked"; message: string; fieldError?: boolean };

export type CardEditBase = { card: TripCard; version: string };
export type CardEditVerification = "conflict" | "unknown";
export type CardEditNotice =
  | { kind: "input"; message: string; field?: "title" | "content" | { linkIndex: number } }
  | { kind: "error" | "login" | "unavailable"; message: string }
  | { kind: "verify"; reason: CardEditVerification; message: string; signIn: boolean }
  | { kind: "review"; latest: CardEditBase };
