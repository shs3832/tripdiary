import { PaperButton } from "@/components/paper-button";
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
  const progressMessage = submission.status === "saving" ? "추가하는 중…" :
    submission.status === "refreshing" ? "목록을 불러오는 중…" : null;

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
          <PaperButton className={styles.button} onClick={retryRefresh}>목록 다시 불러오기</PaperButton>
        ) : (
          <PaperButton type="submit" className={styles.button} disabled={!canSubmit || !title.trim()}
            aria-label={progressMessage ?? undefined} loading={Boolean(progressMessage)}>
            {!progressMessage && (submission.status === "retry-save" ? "다시 시도" : "추가")}
          </PaperButton>
        )}
      </div>
      <p id="note-title-hint" className={styles.hint} role={progressMessage ? "status" : undefined}>
        {progressMessage ?? "입력한 내용은 카드 제목으로 저장돼요."}
      </p>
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
