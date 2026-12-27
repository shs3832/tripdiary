import { useLayoutEffect, useRef } from "react";
import paperButton from "@/components/paper-button.module.css";
import paperDialog from "@/components/paper-dialog.module.css";
import type { CardDeleteState } from "../workspace-types";
import styles from "./trip-delete-dialog.module.css";

export function CardDeleteDetails({ title, hasDraft }: { title: string; hasDraft?: boolean }) {
  return (
    <>
      <p className={paperDialog.context}>{title}</p>
      <div className={paperDialog.impact}>
        <span className={`${paperButton.icon} ${paperDialog.warningIcon}`} aria-hidden="true" />
        <div>
          <strong>제목, 본문, 참고 링크가 함께 삭제돼요.</strong>
          <p>삭제한 카드는 복구할 수 없어요.</p>
          {hasDraft && <p>지금 편집 중인 내용도 저장되지 않아요.</p>}
        </div>
      </div>
    </>
  );
}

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
        {state ? "카드 삭제" : "카드를 삭제할까요?"}
      </h2>
      <div id="delete-description">
        {!state && <CardDeleteDetails title={title} />}
        {busy && <p className={styles.notice} role="status">{state.kind === "deleting" ? "카드를 삭제하는 중…" : "삭제 결과 확인 중…"}</p>}
        {state?.kind === "review" && (
          <p className={styles.notice} role="alert">여행 정보가 변경됐어요. 최신 카드 ‘{state.latest.card.title}’의 내용을 확인한 뒤 메뉴에서 다시 삭제해 주세요.</p>
        )}
        {state && "message" in state && (
          <>
            <p className={styles.notice} role="alert">{state.message}</p>
            {state.signIn && <a className={styles.loginLink} href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</a>}
          </>
        )}
      </div>
      <div className={paperDialog.actions}>
        <button ref={cancel} className={paperButton.secondary} type="button" disabled={busy} onClick={onCancel}>
          {state && !busy ? "닫기" : "취소"}
        </button>
        {!state && <button className={paperButton.danger} type="button" onClick={onConfirm}>카드 삭제</button>}
        {state?.kind === "verify" && <button className={paperButton.primary} type="button" onClick={onVerify}>결과 다시 확인</button>}
      </div>
    </dialog>
  );
}
