"use client";

import { useId, useRef, useState } from "react";
import { signOut } from "@/features/auth/data/auth-api";
import form from "../presentation/trip-form.module.css";
import styles from "../presentation/trip-page.module.css";
import { useLeaveTripSession } from "./trip-session";

export function LogoutButton({
  disabled = false,
  hasDraft = false,
  confirmSignOut,
  onPendingChange,
  onSignedOut,
}: {
  disabled?: boolean;
  hasDraft?: boolean;
  confirmSignOut?: () => boolean;
  onPendingChange?: (pending: boolean) => void;
  onSignedOut?: () => void;
} = {}) {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const leave = useLeaveTripSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const heading = useId();
  const isPending = status === "pending";

  async function submitSignOut() {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    dialog.current?.close();
    setStatus("pending");
    onPendingChange?.(true);

    try {
      await signOut();
    } catch {
      inFlight.current = false;
      setStatus("error");
      onPendingChange?.(false);
      return;
    }

    onSignedOut?.();
    leave();
  }

  function handleSignOut() {
    if (inFlight.current || disabled || confirmSignOut?.() === false) return;
    if (hasDraft) dialog.current?.showModal();
    else void submitSignOut();
  }

  return (
    <div className={styles.logout}>
      <button type="button" onClick={handleSignOut} disabled={disabled || isPending}>
        {isPending ? "로그아웃 중…" : "로그아웃"}
      </button>
      {status === "error" && (
        <p role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>
      )}
      {hasDraft && (
        <dialog ref={dialog} className={form.periodDialog} aria-labelledby={heading}>
          <h2 id={heading}>입력한 내용을 저장하지 않고 로그아웃할까요?</h2>
          <form method="dialog" className={form.periodDialogActions}>
            <button>계속 편집</button>
            <button type="button" onClick={submitSignOut}>저장하지 않고 로그아웃</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
