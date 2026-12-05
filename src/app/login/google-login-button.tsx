"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import styles from "./page.module.css";

function LoginCallbackNotice() {
  const searchParams = useSearchParams();

  if (!searchParams.has("error")) return null;

  return (
    <p className={styles.error} role="alert">
      Google 로그인이 완료되지 않았어요. 다시 시도해 주세요.
    </p>
  );
}

export function GoogleLoginButton() {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const isPending = status === "pending";

  useEffect(() => {
    function resetAfterBack(event: PageTransitionEvent) {
      if (event.persisted) setStatus("idle");
    }

    window.addEventListener("pageshow", resetAfterBack);
    return () => window.removeEventListener("pageshow", resetAfterBack);
  }, []);

  async function startLogin() {
    if (isPending) return;
    setStatus("pending");

    try {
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
      {status === "idle" && (
        <Suspense fallback={null}>
          <LoginCallbackNotice />
        </Suspense>
      )}
      {status === "error" && (
        <p className={styles.error} role="alert">
          Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
    </>
  );
}
