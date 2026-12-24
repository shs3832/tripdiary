import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { cardLinkHostname, type CardLinkDraft } from "../card-links";
import type { CardEditNotice } from "../workspace-types";
import styles from "./card-editor.module.css";
import creationStyles from "./trip-form.module.css";
import tripStyles from "./trip-page.module.css";

export function CardEditorStatus({ workspaceHref, backLabel, status, message, onRetry }: {
  workspaceHref: string;
  backLabel: string;
  status: "loading" | "error" | "missing-card";
  message: string;
  onRetry?: () => void;
}) {
  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <Link href={workspaceHref} className={tripStyles.back}>
          <span className={tripStyles.backIcon} aria-hidden="true" /> {backLabel}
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
  placementLabel: string;
  backLabel: string;
  title: string;
  content: string;
  links: CardLinkDraft[];
  notice: CardEditNotice | null;
  reviewRecreatesLink?: boolean;
  busy: boolean;
  editingLocked: boolean;
  canSave: boolean;
  saveLabel: string;
  leaveDialog: RefObject<HTMLDialogElement | null>;
  logout: ReactNode;
  onRequestLeave: () => void;
  onDiscard: () => void;
  onSave: () => Promise<void>;
  onTitleChange: (title: string) => void;
  onContentChange: (content: string) => void;
  onAddLink: () => void;
  onLinkChange: (key: string, field: "url" | "label", value: string) => void;
  onRemoveLink: (key: string) => void;
  onReview: () => void;
  onVerify: () => Promise<void>;
};

export function CardEditorView({
  tripTitle, placementLabel, backLabel, title, content, links, notice, reviewRecreatesLink, busy, editingLocked, canSave, saveLabel,
  leaveDialog, logout, onRequestLeave, onDiscard, onSave, onTitleChange, onContentChange, onAddLink, onLinkChange,
  onRemoveLink, onReview, onVerify,
}: CardEditorViewProps) {
  const invalidLink = useRef<HTMLInputElement>(null);
  const linkError = notice?.kind === "input" && notice.field && typeof notice.field === "object"
    ? { index: notice.field.linkIndex, message: notice.message }
    : null;
  const invalidLinkIndex = linkError?.index;

  useEffect(() => {
    if (invalidLinkIndex !== undefined) invalidLink.current?.focus();
  }, [invalidLinkIndex]);

  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <header className={`${tripStyles.header} ${tripStyles.actionHeader}`}>
          <button type="button" className={tripStyles.back} disabled={busy} onClick={onRequestLeave}>
            <span className={tripStyles.backIcon} aria-hidden="true" /> {backLabel}
          </button>
          {logout}
        </header>
        <h1>카드 편집</h1>
        <p className={styles.context}>{tripTitle} · {placementLabel}</p>

        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void onSave(); }}>
          <div className={styles.field}>
            <label htmlFor="card-title">카드 제목 <span aria-hidden="true">*</span></label>
            <textarea
              id="card-title"
              className={styles.title}
              rows={1}
              value={title}
              readOnly={editingLocked}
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
              readOnly={editingLocked}
              aria-describedby={notice?.kind === "input" && notice.field === "content" ? "edit-error" : undefined}
              aria-invalid={notice?.kind === "input" && notice.field === "content" || undefined}
              onChange={(event) => onContentChange(event.target.value)}
            />
          </div>
          <fieldset className={styles.links}>
            <legend>참고 링크 (선택)</legend>
            {links.map((link, index) => {
              const number = index + 1;
              const hasError = linkError?.index === index;
              const hostname = cardLinkHostname(link.url);
              return (
                <fieldset className={styles.linkRow} key={link.key}>
                  <legend>링크 {number}</legend>
                  <div className={styles.field}>
                    <label htmlFor={`link-url-${number}`}>URL</label>
                    <input id={`link-url-${number}`} ref={hasError ? invalidLink : undefined}
                      inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
                      autoFocus={link.key.startsWith("new-link-") && !link.url}
                      value={link.url} readOnly={editingLocked} aria-required="true"
                      aria-invalid={hasError || undefined} aria-describedby={hasError ? "link-error" : undefined}
                      placeholder="https://example.com" onChange={(event) => onLinkChange(link.key, "url", event.target.value)} />
                    {hasError && <p className={styles.error} id="link-error" role="alert">{linkError.message}</p>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor={`link-label-${number}`}>표시 이름 (선택)</label>
                    <input id={`link-label-${number}`} value={link.label} readOnly={editingLocked}
                      onChange={(event) => onLinkChange(link.key, "label", event.target.value)} />
                  </div>
                  <div className={styles.linkActions}>
                    {hostname && (
                      <a href={link.url.trim()} target="_blank" rel="noopener noreferrer">{link.label.trim() || hostname}</a>
                    )}
                    <button className={styles.secondary} type="button" disabled={editingLocked}
                      aria-label={`참고 링크 ${number} 삭제`} onClick={() => onRemoveLink(link.key)}>링크 삭제</button>
                  </div>
                </fieldset>
              );
            })}
            <button className={styles.secondary} type="button" disabled={editingLocked} onClick={onAddLink}>참고 링크 추가</button>
          </fieldset>
          {notice && notice.kind !== "review" && !linkError && (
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
                <dt>참고 링크</dt>
                <dd>
                  {notice.latest.card.links.length ? (
                    <ul>
                      {notice.latest.card.links.map((link) => (
                        <li key={link.id}>{link.label ? `${link.label} · ${link.url}` : link.url}</li>
                      ))}
                    </ul>
                  ) : "참고 링크 없음"}
                </dd>
              </dl>
              {reviewRecreatesLink && <p>다른 곳에서 삭제된 링크가 이 화면에서 수정됐어요. 수정한 링크는 새 링크로 저장돼요.</p>}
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
