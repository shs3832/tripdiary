import type { TripCard, TripFieldErrors } from "@/types/trip";

export type WorkspaceTab = "notes" | "schedule";
export type ScheduleFocus = { cardId: string } | { date: string };
export type CardEditorOrigin = { cardId: string; scheduledDate: string | null };
export type CardDeletionResult = { tripId: string; verifiedByRead: boolean };

export type QuickCardSubmission =
  | { status: "idle" | "saving" | "refreshing" | "added" }
  | { status: "retry-save" | "retry-refresh"; message: string; signIn?: boolean; lockEdits?: boolean }
  | { status: "input-error" | "blocked"; message: string; fieldError?: boolean };

export type CardEditBase = { card: TripCard; version: string };
export type CardEditVerification = "conflict" | "unknown";
export type CardDeleteVerification = "rejected" | "unknown";
export type CardDeleteState =
  | { kind: "deleting" | "checking" }
  | { kind: "error" | "unavailable"; message: string; signIn?: boolean }
  | { kind: "verify"; reason: CardDeleteVerification; message: string; signIn: boolean }
  | { kind: "review"; latest: CardEditBase };
export type CardEditNotice =
  | { kind: "input"; message: string; field?: "title" | "content" | { linkIndex: number } }
  | { kind: "error" | "login" | "unavailable"; message: string }
  | { kind: "verify"; reason: CardEditVerification; message: string; signIn: boolean }
  | { kind: "review"; latest: CardEditBase };

export type TripCreationState =
  | { status: "idle" | "pending" }
  | { status: "error"; kind: "input" | "retry" | "login" | "check"; message: string; fields?: TripFieldErrors; lockEdits?: boolean };
