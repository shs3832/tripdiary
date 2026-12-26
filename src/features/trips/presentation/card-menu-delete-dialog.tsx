import { useLayoutEffect, useRef } from "react";
import type { CardDeleteState } from "../workspace-types";
import styles from "./card-editor.module.css";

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
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <h2 id="delete-title" ref={heading} tabIndex={-1}>
        {state ? "카드 삭제" : `‘${title}’ 카드를 삭제할까요?`}
      </h2>
      <div id="delete-description">
        {!state && <p>제목, 본문, 참고 링크가 함께 삭제되며 복구할 수 없어요.</p>}
        {busy && <p role="status">{state.kind === "deleting" ? "카드를 삭제하는 중…" : "삭제 결과 확인 중…"}</p>}
        {state?.kind === "review" && (
          <p role="alert">여행 정보가 변경됐어요. 최신 카드 ‘{state.latest.card.title}’의 내용을 확인한 뒤 메뉴에서 다시 삭제해 주세요.</p>
        )}
        {state && "message" in state && (
          <div className={styles.error}>
            <p role="alert">{state.message}</p>
            {state.signIn && <a href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</a>}
          </div>
        )}
      </div>
      <div className={styles.actions}>
        <button ref={cancel} className={styles.secondary} type="button" disabled={busy} onClick={onCancel}>
          {state && !busy ? "닫기" : "취소"}
        </button>
        {!state && <button className={styles.deleteConfirm} type="button" onClick={onConfirm}>카드 삭제</button>}
        {state?.kind === "verify" && <button className={styles.save} type="button" onClick={onVerify}>결과 다시 확인</button>}
      </div>
    </dialog>
  );
}
