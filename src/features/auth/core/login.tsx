"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { startGoogleLogin } from "../data/auth-api";
import { LoginCallbackNotice, LoginView } from "../presentation/login-view";

function LoginCallback() {
  const searchParams = useSearchParams();
  return searchParams.has("error") ? <LoginCallbackNotice /> : null;
}

export function Login() {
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
      window.location.assign(await startGoogleLogin());
    } catch {
      setStatus("error");
    }
  }

  return <LoginView status={status} onLogin={startLogin}
    callbackNotice={<Suspense fallback={null}><LoginCallback /></Suspense>} />;
}
