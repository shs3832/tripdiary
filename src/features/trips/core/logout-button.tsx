"use client";

import { useRef, useState } from "react";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { signOut } from "@/features/auth/data/auth-api";
import styles from "../presentation/trip-page.module.css";
import { useTripSession } from "./trip-session";

export function LogoutButton({
  disabled = false,
  hasDraft = false,
  buttonClassName,
  confirmSignOut,
  onPendingChange,
  onSignedOut,
}: {
  disabled?: boolean;
  hasDraft?: boolean;
  buttonClassName?: string;
  confirmSignOut?: () => boolean;
  onPendingChange?: (pending: boolean) => void;
  onSignedOut?: () => void;
} = {}) {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const { finishSignOut } = useTripSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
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
    finishSignOut();
  }

  function handleSignOut() {
    if (inFlight.current || disabled || confirmSignOut?.() === false) return;
    if (hasDraft) dialog.current?.showModal();
    else void submitSignOut();
  }

  return (
    <div className={styles.logout}>
      <button type="button" className={buttonClassName} onClick={handleSignOut} disabled={disabled || isPending}>
        {isPending ? "로그아웃 중…" : "로그아웃"}
      </button>
      {status === "error" && (
        <p role="alert">로그아웃하지 못했습니다. 다시 시도해 주세요.</p>
      )}
      {hasDraft && (
        <PaperConfirmDialog ref={dialog} title="로그아웃하시겠습니까?"
          description="저장하지 않은 내용은 사라집니다."
          cancelLabel="계속 편집" confirmLabel="저장하지 않고 로그아웃" onConfirm={submitSignOut} />
      )}
    </div>
  );
}
