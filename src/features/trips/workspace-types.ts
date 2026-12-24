import type { TripCard } from "@/types/trip";

export type WorkspaceTab = "notes" | "schedule";
export type ScheduleFocus = { cardId: string } | { date: string };

export type QuickCardSubmission =
  | { status: "idle" | "saving" | "refreshing" | "added" }
  | { status: "retry-save" | "retry-refresh"; message: string; signIn?: boolean; lockEdits?: boolean }
  | { status: "input-error" | "blocked"; message: string; fieldError?: boolean };

export type CardEditBase = { card: TripCard; version: string };
export type CardEditVerification = "conflict" | "unknown";
export type CardEditNotice =
  | { kind: "input" | "error" | "login" | "unavailable"; message: string; field?: "title" | "content" }
  | { kind: "verify"; reason: CardEditVerification; message: string; signIn: boolean }
  | { kind: "review"; latest: CardEditBase };
