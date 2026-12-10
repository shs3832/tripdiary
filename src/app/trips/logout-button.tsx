"use client";

import { useState } from "react";
import styles from "./page.module.css";

export function LogoutButton({
  disabled = false,
  confirmSignOut,
  onSignedOut,
}: {
  disabled?: boolean;
  confirmSignOut?: () => boolean;
  onSignedOut?: () => void;
} = {}) {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const isPending = status === "pending";

  async function signOut() {
    if (isPending || disabled || confirmSignOut?.() === false) return;
    setStatus("pending");

    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST" });

      if (!response.ok) throw new Error("Could not sign out");

      const result = (await response.json()) as { success?: unknown };
      if (result?.success !== true) {
        throw new Error("Unexpected sign-out response");
      }

      onSignedOut?.();
      window.location.replace("/login");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className={styles.logout}>
      <button type="button" onClick={signOut} disabled={disabled || isPending}>
        {isPending ? "로그아웃 중…" : "로그아웃"}
      </button>
      {status === "error" && (
        <p role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>
      )}
    </div>
  );
}
