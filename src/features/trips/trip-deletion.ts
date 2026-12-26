export type TripDeletionCheck = "preview" | "changed" | "unknown";

type DeletionPreview = { title: string; cardCount: number; version: string };

export type TripDeletionState =
  | { kind: "checking"; reason: TripDeletionCheck }
  | { kind: "confirm"; preview: DeletionPreview; message?: string }
  | { kind: "deleting"; preview: DeletionPreview }
  | { kind: "check-error"; reason: TripDeletionCheck; message: string; signIn: boolean }
  | { kind: "unavailable" };
