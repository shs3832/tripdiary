import Link from "next/link";
import paperButton from "@/components/paper-button.module.css";
import type { QuickCardSubmission } from "../workspace-types";
import styles from "./quick-card-form.module.css";

type QuickCardFormProps = {
  title: string;
  submission: QuickCardSubmission;
  canSubmit: boolean;
  changeTitle: (title: string) => void;
  addCard: () => Promise<void>;
  retryRefresh: () => Promise<void>;
};

export function QuickCardForm({
  title, submission, canSubmit, changeTitle, addCard, retryRefresh,
}: QuickCardFormProps) {
  const error = "message" in submission ? submission : null;
  const hasTitleError = submission.status === "input-error" && submission.fieldError;
  const progressMessage = submission.status === "saving" ? "추가하는 중…" :
    submission.status === "refreshing" ? "목록을 불러오는 중…" : null;
  const buttonClassName = `${paperButton.primary} ${styles.button}`;

  return (
    <form className={styles.form} onSubmit={(event) => {
      event.preventDefault();
      void addCard();
    }}>
      <label htmlFor="note-title">이번 여행에서 하고 싶은 것은?</label>
      <div className={styles.entry}>
        <textarea
          id="note-title"
          rows={1}
          value={title}
          placeholder="하고 싶은 것을 적어보세요"
          aria-describedby={hasTitleError ? "note-title-hint note-error" : "note-title-hint"}
          aria-invalid={hasTitleError || undefined}
          readOnly={!canSubmit || (submission.status === "retry-save" && submission.lockEdits)}
          onChange={(event) => changeTitle(event.target.value)}
        />
        {submission.status === "retry-refresh" ? (
          <button type="button" className={buttonClassName} onClick={retryRefresh}>목록 다시 불러오기</button>
        ) : (
          <button type="submit" className={buttonClassName} disabled={!canSubmit || !title.trim()}
            aria-label={progressMessage ?? undefined} data-loading={progressMessage ? true : undefined}>
            {progressMessage ? (
              <span className={`${paperButton.icon} ${paperButton.loadingIcon}`} aria-hidden="true" />
            ) : submission.status === "retry-save" ? "다시 시도" : "추가"}
          </button>
        )}
      </div>
      <p id="note-title-hint" className={styles.hint} role={progressMessage ? "status" : undefined}>
        {progressMessage ?? "입력한 내용은 카드 제목으로 저장돼요."}
      </p>
      {error && (
        <div className={styles.error}>
          <p id="note-error" role="alert">{error.message}</p>
          {"signIn" in error && error.signIn && (
            <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
          )}
        </div>
      )}
    </form>
  );
}
