"use client";

import { useState } from "react";
import { signOut } from "../data/auth-api";
import styles from "../presentation/trip-page.module.css";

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

  async function handleSignOut() {
    if (isPending || disabled || confirmSignOut?.() === false) return;
    setStatus("pending");

    try {
      await signOut();

      onSignedOut?.();
      window.location.replace("/login");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className={styles.logout}>
      <button type="button" onClick={handleSignOut} disabled={disabled || isPending}>
        {isPending ? "로그아웃 중…" : "로그아웃"}
      </button>
      {status === "error" && (
        <p role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>
      )}
    </div>
  );
}
