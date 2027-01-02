import { useLayoutEffect, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import paperDialog from "@/components/paper-dialog.module.css";
import type { CardDeleteState } from "../workspace-types";
import { CardDeleteDetails, deletionTitle } from "./trip-delete-warning";
import { TripSignInLink } from "./trip-sign-in-link";
import styles from "./trip-delete-dialog.module.css";

export function CardMenuDeleteDialog({ title, state, onCancel, onConfirm, onVerify }: {
  title: string;
  state: CardDeleteState | null;
  onCancel: () => void;
  onConfirm: () => void;
  onVerify: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = state?.kind === "deleting" || state?.kind === "checking";

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  useLayoutEffect(() => {
    (busy ? heading : cancel).current?.focus();
  }, [busy]);

  return (
    <dialog ref={dialog} className={paperDialog.dialog} aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <h2 id="delete-title" ref={heading} tabIndex={-1}>
        {state ? "노트 삭제" : deletionTitle(title)}
      </h2>
      <div id="delete-description">
        {!state && <CardDeleteDetails />}
        {busy && <p className={styles.notice} role="status">{state.kind === "deleting" ? "삭제 중" : "삭제 결과 확인 중"}</p>}
        {state?.kind === "review" && (
          <p className={styles.notice} role="alert">여행 정보가 변경됐습니다. 최신 노트 ‘{state.latest.card.title}’의 내용을 확인한 뒤 메뉴에서 다시 삭제해 주세요.</p>
        )}
        {state && "message" in state && (
          <>
            <p className={styles.notice} role="alert">{state.message}</p>
            {state.signIn && <TripSignInLink className={styles.loginLink} />}
          </>
        )}
      </div>
      <div className={paperDialog.actions}>
        <PaperButton ref={cancel} variant="secondary" disabled={busy} onClick={onCancel}>
          {state && !busy ? "닫기" : "취소"}
        </PaperButton>
        {!state && <PaperButton variant="danger" onClick={onConfirm}>노트 삭제</PaperButton>}
        {state?.kind === "verify" && <PaperButton onClick={onVerify}>결과 다시 확인</PaperButton>}
      </div>
    </dialog>
  );
}
