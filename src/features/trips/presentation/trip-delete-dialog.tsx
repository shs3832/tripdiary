import { useId, useLayoutEffect, useRef } from "react";
import type { TripDeletionState } from "../trip-deletion";
import form from "./trip-form.module.css";
import styles from "./trip-settings.module.css";

export function TripDeleteDialog({ state, hasDraft, onCancel, onConfirm, onRetry, onExit }: {
  state: TripDeletionState;
  hasDraft: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onRetry: () => void;
  onExit: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const busy = state.kind === "checking" || state.kind === "deleting";
  const preview = state.kind === "confirm" || state.kind === "deleting" ? state.preview : null;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  useLayoutEffect(() => {
    (busy ? heading : cancelButton).current?.focus();
  }, [busy]);

  function cancel() {
    if (busy) return;
    dialog.current?.close();
    onCancel();
  }

  return (
    <dialog ref={dialog} className={`${form.periodDialog} ${styles.deletionDialog}`}
      aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); cancel(); }}>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {state.kind === "unavailable" ? "여행을 열 수 없어요" : "여행을 삭제할까요?"}
      </h2>
      <div id={descriptionId}>
        {preview && (
          <>
            <p className={styles.deletionTitle}>{preview.title}</p>
            <div className={styles.deletionImpact}>
              {preview.cardCount === 0 ? <strong>카드 0개 · 참고 링크 없음</strong> : (
                <>
                  <strong>카드 {preview.cardCount}개와 참고 링크가 함께 삭제돼요.</strong>
                  <span>미배정 카드와 일정에 배치한 카드 포함</span>
                </>
              )}
            </div>
            <p>삭제한 여행은 복구할 수 없어요.</p>
            {hasDraft && <p>저장하지 않은 입력도 사라져요.</p>}
          </>
        )}
        {state.kind === "confirm" && state.message && <p role="status">{state.message}</p>}
        {state.kind === "checking" && (
          <p role="status">{state.reason === "unknown" ? "삭제 결과 확인 중…" : "최신 여행 정보 확인 중…"}</p>
        )}
        {state.kind === "deleting" && <p role="status">여행을 삭제하는 중…</p>}
        {state.kind === "check-error" && (
          <>
            <p role="alert">{state.message}</p>
            {state.signIn && <a className={form.loginLink} href="/login" target="_blank" rel="noopener">새 탭에서 로그인</a>}
          </>
        )}
        {state.kind === "unavailable" && (
          <p>{hasDraft ? "내 여행으로 가면 저장하지 않은 입력이 사라져요." : "내 여행에서 목록을 확인해 주세요."}</p>
        )}
      </div>
      <div className={`${form.periodDialogActions} ${styles.deletionActions}`}>
        <button ref={cancelButton} type="button" disabled={busy} onClick={cancel}>취소</button>
        {(state.kind === "confirm" || state.kind === "deleting") && (
          <button className={styles.confirmDelete} type="button" disabled={busy} onClick={onConfirm}>여행 삭제</button>
        )}
        {state.kind === "check-error" && (
          <button type="button" onClick={onRetry}>{state.reason === "unknown" ? "결과 다시 확인" : "여행 다시 확인"}</button>
        )}
        {state.kind === "unavailable" && <button type="button" onClick={onExit}>내 여행으로</button>}
      </div>
    </dialog>
  );
}
