import { useId, useLayoutEffect, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import paperDialog from "@/components/paper-dialog.module.css";
import type { TripDeletionState } from "../trip-deletion";
import { TripDeleteWarning } from "./trip-delete-warning";
import { TripSignInLink } from "./trip-sign-in-link";
import styles from "./trip-delete-dialog.module.css";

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
  const deleting = state.kind === "deleting";
  const busy = state.kind === "checking" || deleting;
  const preview = state.kind === "confirm" || deleting ? state.preview : null;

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
    <dialog ref={dialog} className={paperDialog.dialog}
      aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); cancel(); }}>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {state.kind === "unavailable" ? "여행을 열 수 없어요" : "여행을 삭제할까요?"}
      </h2>
      <div id={descriptionId}>
        {preview && (
          <>
            <TripDeleteWarning title={preview.title}>
              <strong>{preview.cardCount === 0 ? "카드 0개 · 참고 링크 없음" : `카드 ${preview.cardCount}개와 참고 링크가 함께 삭제돼요.`}</strong>
              {preview.cardCount > 0 && <p>미배정 카드와 일정에 배치한 카드 포함</p>}
              <p>삭제한 여행은 복구할 수 없어요.</p>
            </TripDeleteWarning>
            {hasDraft && <p className={styles.notice}>저장하지 않은 입력도 사라져요.</p>}
          </>
        )}
        {state.kind === "confirm" && state.message && <p className={styles.notice} role="status">{state.message}</p>}
        {state.kind === "checking" && (
          <p className={styles.notice} role="status">{state.reason === "unknown" ? "삭제 결과 확인 중…" : "최신 여행 정보 확인 중…"}</p>
        )}
        {deleting && <p className={styles.notice} role="status">여행을 삭제하는 중…</p>}
        {state.kind === "check-error" && (
          <>
            <p className={styles.notice} role="alert">{state.message}</p>
            {state.signIn && <TripSignInLink className={styles.loginLink} />}
          </>
        )}
        {state.kind === "unavailable" && (
          <p className={styles.notice}>{hasDraft ? "내 여행으로 가면 저장하지 않은 입력이 사라져요." : "내 여행에서 목록을 확인해 주세요."}</p>
        )}
      </div>
      <div className={paperDialog.actions}>
        <PaperButton ref={cancelButton} variant="secondary" disabled={busy} onClick={cancel}>취소</PaperButton>
        {preview && (
          <PaperButton variant="danger" disabled={busy} loading={deleting} onClick={onConfirm}>
            여행 삭제
          </PaperButton>
        )}
        {state.kind === "check-error" && (
          <PaperButton onClick={onRetry}>
            {state.reason === "unknown" ? "결과 다시 확인" : "여행 다시 확인"}
          </PaperButton>
        )}
        {state.kind === "unavailable" && (
          <PaperButton onClick={onExit}>내 여행으로</PaperButton>
        )}
      </div>
    </dialog>
  );
}
