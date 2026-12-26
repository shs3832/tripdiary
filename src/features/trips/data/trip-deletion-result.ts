export type TripDeletionResult = "deleted" | "unavailable";

const storageKey = "trip-diary:trip-deletion-result";

export function rememberTripDeletionResult(result: TripDeletionResult) {
  try {
    sessionStorage.setItem(storageKey, result);
  } catch {
    // The trip list can still open if browser storage is unavailable.
  }
}

export function consumeTripDeletionResult(): TripDeletionResult | null {
  try {
    const result = sessionStorage.getItem(storageKey);
    sessionStorage.removeItem(storageKey);
    return result === "deleted" || result === "unavailable" ? result : null;
  } catch {
    return null;
  }
}
