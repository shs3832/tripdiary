export type TripDeletionResult = "deleted" | "unavailable";

const storageKey = "trip-diary:trip-deletion-result";

export function rememberTripDeletionResult(result: TripDeletionResult) {
  try {
    sessionStorage.setItem(storageKey, result);
  } catch {
    // The trip list can still open if browser storage is unavailable.
  }
}

export function readTripDeletionResult(): TripDeletionResult | null {
  try {
    const result = sessionStorage.getItem(storageKey);
    return result === "deleted" || result === "unavailable" ? result : null;
  } catch {
    return null;
  }
}

export function clearTripDeletionResult() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // Browser storage may be disabled.
  }
}
