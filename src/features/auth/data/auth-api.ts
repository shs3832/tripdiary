export const signInMessage = "로그인 세션이 만료됐습니다. 새 탭에서 로그인한 뒤 이 화면으로 돌아와 다시 시도해 주세요.";

export async function readTripSession(signal: AbortSignal) {
  const response = await fetch("/api/auth/get-session", { cache: "no-store", signal });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Could not check session");

  const result = (await response.json()) as { session?: unknown; user?: { id?: unknown } } | null;
  if (result === null) return null;
  if (!result?.session || typeof result.user?.id !== "string" || !result.user.id) {
    throw new Error("Unexpected session response");
  }
  return result.user.id;
}

export async function signOut() {
  const response = await fetch("/api/auth/sign-out", { method: "POST" });
  if (!response.ok) throw new Error("Could not sign out");

  const result = (await response.json()) as { success?: unknown };
  if (result?.success !== true) throw new Error("Unexpected sign-out response");
}

export async function startGoogleLogin() {
  const response = await fetch("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: "google",
      callbackURL: "/trips",
      errorCallbackURL: "/login",
      disableRedirect: true,
    }),
  });

  if (!response.ok) {
    throw new Error("Could not start Google sign-in");
  }

  const data = (await response.json()) as { url?: unknown };
  const googleUrl = typeof data?.url === "string" ? new URL(data.url) : null;

  if (googleUrl?.origin !== "https://accounts.google.com") {
    throw new Error("Unexpected Google sign-in URL");
  }
  return googleUrl.href;
}
