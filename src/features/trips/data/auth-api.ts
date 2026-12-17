export const signInMessage = "로그인 세션이 만료됐어요. 새 탭에서 로그인한 뒤 다시 시도해 주세요.";

export async function signOut() {
  const response = await fetch("/api/auth/sign-out", { method: "POST" });
  if (!response.ok) throw new Error("Could not sign out");

  const result = (await response.json()) as { success?: unknown };
  if (result?.success !== true) throw new Error("Unexpected sign-out response");
}
