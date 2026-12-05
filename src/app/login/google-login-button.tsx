"use client";

import { useState } from "react";
import styles from "./page.module.css";

export function GoogleLoginButton() {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const isPending = status === "pending";

  async function startLogin() {
    if (isPending) return;
    setStatus("pending");

    try {
      const response = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL: "/",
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

      window.location.assign(googleUrl.href);
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <button type="button" onClick={startLogin} disabled={isPending}>
        {isPending ? "Google로 이동 중…" : "Google로 계속하기"}
      </button>
      {status === "error" && (
        <p className={styles.error} role="alert">
          Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
    </>
  );
}
