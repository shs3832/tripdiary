import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import type { QuickCardSubmission } from "../workspace-types";
import styles from "./quick-card-form.module.css";
import { TripSignInLink } from "./trip-sign-in-link";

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
  const progressMessage = submission.status === "saving" ? "저장 중" :
    submission.status === "refreshing" ? "목록 불러오는 중" : null;

  return (
    <form className={styles.form} onSubmit={(event) => {
      event.preventDefault();
      void addCard();
    }}>
      <label className="visually-hidden" htmlFor="note-title">노트 제목</label>
      <div className={styles.entry}>
        <textarea
          id="note-title"
          rows={1}
          value={title}
          placeholder="예: 차탄 해변 산책"
          aria-describedby={hasTitleError ? "note-error" : undefined}
          aria-invalid={hasTitleError || undefined}
          readOnly={!canSubmit || (submission.status === "retry-save" && submission.lockEdits)}
          onChange={(event) => changeTitle(event.target.value)}
        />
        {submission.status === "retry-refresh" ? (
          <PaperButton className={styles.button} onClick={retryRefresh}>목록 다시 불러오기</PaperButton>
        ) : (
          <PaperButton type="submit" className={styles.button} disabled={!canSubmit || !title.trim()}
            icon={<PaperButtonIcon name={submission.status === "retry-save" ? "retry" : "plus"} />}
            loading={Boolean(progressMessage)}>
            {progressMessage ?? (submission.status === "retry-save" ? "다시 시도" : "노트 추가")}
          </PaperButton>
        )}
      </div>
      <span className="visually-hidden" role="status">{progressMessage}</span>
      {error && (
        <div className={styles.error}>
          <p id="note-error" role="alert">{error.message}</p>
          {"signIn" in error && error.signIn && (
            <TripSignInLink />
          )}
        </div>
      )}
    </form>
  );
}
