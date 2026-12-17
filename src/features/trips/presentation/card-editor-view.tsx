import Link from "next/link";
import type { ReactNode, RefObject } from "react";
import type { CardEditNotice } from "../workspace-types";
import styles from "./card-editor.module.css";
import creationStyles from "./trip-form.module.css";
import tripStyles from "./trip-page.module.css";

export function CardEditorStatus({ notesHref, status, message, onRetry }: {
  notesHref: string;
  status: "loading" | "error" | "missing-card";
  message: string;
  onRetry?: () => void;
}) {
  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <Link href={notesHref} className={creationStyles.back}>
          <span className={creationStyles.backIcon} aria-hidden="true" />여행 노트
        </Link>
        <h1>카드 편집</h1>
        {status === "loading" && (
          <p role="status">카드를 불러오는 중…</p>
        )}
        {status === "missing-card" && <p role="alert">{message}</p>}
        {status === "error" && (
          <div className={tripStyles.message}>
            <p role="alert">{message}</p>
            {onRetry && <button className={tripStyles.retry} type="button" onClick={onRetry}>다시 시도</button>}
          </div>
        )}
      </div>
    </main>
  );
}

type CardEditorViewProps = {
  tripTitle: string;
  title: string;
  content: string;
  notice: CardEditNotice | null;
  busy: boolean;
  canSave: boolean;
  saveLabel: string;
  leaveDialog: RefObject<HTMLDialogElement | null>;
  logout: ReactNode;
  onRequestLeave: () => void;
  onDiscard: () => void;
  onSave: () => Promise<void>;
  onTitleChange: (title: string) => void;
  onContentChange: (content: string) => void;
  onReview: () => void;
  onVerify: () => Promise<void>;
};

export function CardEditorView({
  tripTitle, title, content, notice, busy, canSave, saveLabel, leaveDialog, logout,
  onRequestLeave, onDiscard, onSave, onTitleChange, onContentChange, onReview, onVerify,
}: CardEditorViewProps) {
  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <header className={`${tripStyles.header} ${creationStyles.header}`}>
          <button type="button" className={creationStyles.back} disabled={busy} onClick={onRequestLeave}>
            <span className={creationStyles.backIcon} aria-hidden="true" />여행 노트
          </button>
          {logout}
        </header>
        <h1>카드 편집</h1>
        <p className={styles.context}>{tripTitle} · 미배정</p>

        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void onSave(); }}>
          <div className={styles.field}>
            <label htmlFor="card-title">카드 제목 <span aria-hidden="true">*</span></label>
            <textarea
              id="card-title"
              className={styles.title}
              rows={1}
              value={title}
              readOnly={busy}
              required
              aria-describedby={notice?.kind === "input" && notice.field === "title" ? "title-hint edit-error" : "title-hint"}
              aria-invalid={notice?.kind === "input" && notice.field === "title" || undefined}
              onChange={(event) => onTitleChange(event.target.value)}
            />
            <p className={styles.hint} id="title-hint">여행 노트와 일정에 표시되는 제목이에요.</p>
          </div>
          <div className={styles.field}>
            <label htmlFor="card-content">내용 (선택)</label>
            <textarea
              id="card-content"
              className={styles.description}
              value={content}
              readOnly={busy}
              aria-describedby={notice?.kind === "input" && notice.field === "content" ? "edit-error" : undefined}
              aria-invalid={notice?.kind === "input" && notice.field === "content" || undefined}
              onChange={(event) => onContentChange(event.target.value)}
            />
          </div>
          {notice && notice.kind !== "review" && (
            <div className={styles.error}>
              <p id="edit-error" role="alert">{notice.message}</p>
              {(notice.kind === "login" || (notice.kind === "verify" && notice.signIn)) && (
                <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
              )}
              {notice.kind === "verify" && (
                <button className={styles.secondary} disabled={busy} type="button" onClick={onVerify}>
                  저장 상태 다시 확인
                </button>
              )}
            </div>
          )}
          {notice?.kind === "review" && (
            <section className={styles.review} aria-labelledby="latest-heading">
              <h2 id="latest-heading">최신 저장 내용</h2>
              <p role="alert">이 여행이 다른 곳에서 변경됐어요. 아래 내용과 작성 중인 입력을 확인해 주세요.</p>
              <dl>
                <dt>카드 제목</dt><dd>{notice.latest.card.title}</dd>
                <dt>내용</dt><dd>{notice.latest.card.content ?? "내용 없음"}</dd>
              </dl>
              <button className={styles.secondary} type="button" onClick={onReview}>최신 내용 확인했어요</button>
            </section>
          )}
          <button className={styles.save} disabled={!canSave} type="submit">
            {saveLabel}
          </button>
        </form>

        <dialog className={styles.dialog} ref={leaveDialog} aria-labelledby="leave-title">
          <h2 id="leave-title">변경사항을 저장하지 않고 나갈까요?</h2>
          <p>지금까지 입력한 내용은 사라져요.</p>
          <form method="dialog" className={styles.actions}>
            <button className={styles.save} type="submit">계속 편집</button>
            <button className={styles.secondary} type="button" onClick={onDiscard}>저장하지 않고 나가기</button>
          </form>
        </dialog>
      </div>
    </main>
  );
}
