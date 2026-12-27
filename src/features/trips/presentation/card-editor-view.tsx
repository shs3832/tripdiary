import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import paperButton from "@/components/paper-button.module.css";
import paperDialog from "@/components/paper-dialog.module.css";
import feedback from "@/components/paper-feedback.module.css";
import { PaperPageState } from "@/components/paper-page-state";
import paperField from "@/components/paper-text-field.module.css";
import { cardLinkHostname, type CardLinkDraft } from "../card-links";
import type { TripCard } from "@/types/trip";
import type { CardDeleteState, CardEditNotice } from "../workspace-types";
import { CardDeleteDetails } from "./card-menu-delete-dialog";
import styles from "./card-editor.module.css";
import { PaperTripHeader } from "./paper-trip-header";
import layout from "./trip-create.module.css";

function CardEditorShell({ back, logout, context, children }: {
  back: ReactNode;
  logout?: ReactNode;
  context?: string;
  children: ReactNode;
}) {
  return (
    <main className={layout.page}>
      <PaperTripHeader back={back} logout={logout}>
        <h1>카드 편집</h1>
        {context && <p className={styles.context}>{context}</p>}
      </PaperTripHeader>
      {children}
    </main>
  );
}

export function CardEditorStatus({ workspaceHref, backLabel, status, message, onRetry }: {
  workspaceHref: string;
  backLabel: string;
  status: "loading" | "error" | "missing-card";
  message: string;
  onRetry?: () => void;
}) {
  return (
    <CardEditorShell
      back={
        <Link href={workspaceHref} className={layout.back}>
          <span className={layout.backIcon} aria-hidden="true" /> {backLabel}
        </Link>
      }
    >
      <div className={layout.content}>
        {status === "loading" ? <PaperPageState loading message="카드를 불러오는 중…" /> : (
          <PaperPageState message={message}>
            {onRetry && <button className={paperButton.primary} type="button" onClick={onRetry}>다시 시도</button>}
          </PaperPageState>
        )}
      </div>
    </CardEditorShell>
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
  savePending: boolean;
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
  deleteDialog: RefObject<HTMLDialogElement | null>;
  deletion: {
    state: CardDeleteState | null;
    cardTitle: string;
    dirty: boolean;
    canDelete: boolean;
    onConfirm: () => void;
    onVerify: () => Promise<void>;
  };
};

function SavedCardDetails({ card }: { card: TripCard }) {
  return (
    <dl>
      <dt>카드 제목</dt><dd>{card.title}</dd>
      <dt>내용</dt><dd>{card.content ?? "내용 없음"}</dd>
      <dt>참고 링크</dt>
      <dd>
        {card.links.length ? (
          <ul>
            {card.links.map((link) => (
              <li key={link.id}>{link.label ? `${link.label} · ${link.url}` : link.url}</li>
            ))}
          </ul>
        ) : "참고 링크 없음"}
      </dd>
    </dl>
  );
}

export function CardEditorView({
  tripTitle, placementLabel, backLabel, title, content, links, notice, reviewRecreatesLink, busy, editingLocked, canSave, savePending, saveLabel,
  leaveDialog, logout, onRequestLeave, onDiscard, onSave, onTitleChange, onContentChange, onAddLink, onLinkChange,
  onRemoveLink, onReview, onVerify, deleteDialog, deletion,
}: CardEditorViewProps) {
  const deleteState = deletion.state;
  const invalidLink = useRef<HTMLInputElement>(null);
  const linkError = notice?.kind === "input" && notice.field && typeof notice.field === "object"
    ? { index: notice.field.linkIndex, message: notice.message }
    : null;
  const invalidLinkIndex = linkError?.index;

  useEffect(() => {
    if (invalidLinkIndex !== undefined) invalidLink.current?.focus();
  }, [invalidLinkIndex]);

  return (
    <CardEditorShell
      back={
        <button type="button" className={layout.back} disabled={busy} onClick={onRequestLeave}>
          <span className={layout.backIcon} aria-hidden="true" /> {backLabel}
        </button>
      }
      logout={logout}
      context={`${tripTitle} · ${placementLabel}`}
    >
      <div className={layout.content}>
        <form className={styles.form} aria-busy={savePending || undefined} onSubmit={(event) => { event.preventDefault(); void onSave(); }}>
          <div className={paperField.field}>
            <label className={paperField.label} htmlFor="card-title">카드 제목 <span aria-hidden="true">*</span></label>
            <textarea
              id="card-title"
              className={`${paperField.surface} ${styles.title}`}
              rows={1}
              value={title}
              readOnly={editingLocked}
              required
              aria-describedby={notice?.kind === "input" && notice.field === "title" ? "title-hint edit-error" : "title-hint"}
              aria-invalid={notice?.kind === "input" && notice.field === "title" || undefined}
              onChange={(event) => onTitleChange(event.target.value)}
            />
            <p className={paperField.hint} id="title-hint">여행 노트와 일정에 표시되는 제목이에요.</p>
          </div>
          <div className={paperField.field}>
            <label className={paperField.label} htmlFor="card-content">내용 (선택)</label>
            <textarea
              id="card-content"
              className={`${paperField.surface} ${styles.description}`}
              value={content}
              readOnly={editingLocked}
              aria-describedby={notice?.kind === "input" && notice.field === "content" ? "edit-error" : undefined}
              aria-invalid={notice?.kind === "input" && notice.field === "content" || undefined}
              onChange={(event) => onContentChange(event.target.value)}
            />
          </div>
          <fieldset className={styles.links}>
            <legend className={paperField.label}>참고 링크 (선택)</legend>
            {links.map((link, index) => {
              const number = index + 1;
              const hasError = linkError?.index === index;
              const hostname = cardLinkHostname(link.url);
              return (
                <fieldset className={styles.linkRow} key={link.key} aria-label={`참고 링크 ${number}`}>
                  {links.length > 1 && <legend>링크 {number}</legend>}
                  <div className={paperField.field}>
                    <label className={paperField.label} htmlFor={`link-url-${number}`}>URL</label>
                    <input className={`${paperField.surface} ${paperField.input}`} id={`link-url-${number}`} ref={hasError ? invalidLink : undefined}
                      inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
                      autoFocus={link.key.startsWith("new-link-") && !link.url}
                      value={link.url} readOnly={editingLocked} aria-required="true"
                      aria-invalid={hasError || undefined} aria-describedby={hasError ? "link-error" : undefined}
                      placeholder="https://example.com" onChange={(event) => onLinkChange(link.key, "url", event.target.value)} />
                    {hasError && <p className={paperField.error} id="link-error" role="alert">{linkError.message}</p>}
                  </div>
                  <div className={paperField.field}>
                    <label className={paperField.label} htmlFor={`link-label-${number}`}>표시 이름 (선택)</label>
                    <input className={`${paperField.surface} ${paperField.input}`} id={`link-label-${number}`} value={link.label} readOnly={editingLocked}
                      onChange={(event) => onLinkChange(link.key, "label", event.target.value)} />
                  </div>
                  <div className={styles.linkActions}>
                    {hostname && (
                      <a href={link.url.trim()} target="_blank" rel="noopener noreferrer">
                        <span className={`${paperButton.icon} ${styles.linkIcon}`} aria-hidden="true" />
                        <span>{link.label.trim() || hostname}</span>
                      </a>
                    )}
                    <button className={`${styles.textAction} ${styles.removeLink}`} type="button" disabled={editingLocked}
                      aria-label={`참고 링크 ${number} 삭제`} onClick={() => onRemoveLink(link.key)}>링크 삭제</button>
                  </div>
                </fieldset>
              );
            })}
            <button className={styles.textAction} type="button" disabled={editingLocked} onClick={onAddLink}>
              <span className={`${paperButton.icon} ${paperButton.plusIcon}`} aria-hidden="true" />
              참고 링크 추가
            </button>
          </fieldset>
          {notice && notice.kind !== "review" && !linkError && (
            <div className={notice.kind === "input" ? styles.error : `${feedback.panel} ${styles.error}`}>
              <p id="edit-error" role="alert">{notice.message}</p>
              {(notice.kind === "login" || (notice.kind === "verify" && notice.signIn)) && (
                <Link className={paperButton.secondary} href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
              )}
              {notice.kind === "verify" && (
                <button className={paperButton.primary} disabled={busy} type="button" onClick={onVerify}>
                  저장 상태 다시 확인
                </button>
              )}
            </div>
          )}
          {notice?.kind === "review" && (
            <section className={`${feedback.panel} ${styles.review}`} aria-labelledby="latest-heading">
              <h2 id="latest-heading">최신 저장 내용</h2>
              <p role="alert">이 여행이 다른 곳에서 변경됐어요. 아래 내용과 작성 중인 입력을 확인해 주세요.</p>
              <SavedCardDetails card={notice.latest.card} />
              {reviewRecreatesLink && <p>다른 곳에서 삭제된 링크가 이 화면에서 수정됐어요. 수정한 링크는 새 링크로 저장돼요.</p>}
              <button className={paperButton.primary} type="button" onClick={onReview}>최신 내용 확인했어요</button>
            </section>
          )}
          <button className={paperButton.primary} disabled={!canSave} data-loading={savePending || undefined} type="submit">
            {savePending && <span className={`${paperButton.icon} ${paperButton.loadingIcon}`} aria-hidden="true" />}
            {saveLabel}
          </button>
        </form>

        <div className={styles.deleteSection}>
          <button className={`${styles.textAction} ${styles.deleteTrigger}`} type="button" disabled={!deletion.canDelete}
            onClick={() => deleteDialog.current?.showModal()}>
            카드 삭제
          </button>
          {(deleteState?.kind === "deleting" || deleteState?.kind === "checking") && (
            <p className={styles.hint} role="status">
              {deleteState.kind === "deleting" ? "카드를 삭제하는 중…" : "삭제 결과 확인 중…"}
            </p>
          )}
          {deleteState?.kind === "review" && (
            <section className={`${feedback.panel} ${styles.review}`} aria-labelledby="delete-review-heading">
              <h2 id="delete-review-heading">최신 저장 내용</h2>
              <p role="alert">여행 정보가 바뀌었어요. 최신 카드 내용을 확인해 주세요.</p>
              <SavedCardDetails card={deleteState.latest.card} />
              {reviewRecreatesLink && <p>다른 곳에서 삭제된 링크가 이 화면에서 수정됐어요. 수정한 링크는 새 링크로 저장돼요.</p>}
              <button className={paperButton.primary} type="button" onClick={onReview}>최신 내용 확인했어요</button>
            </section>
          )}
          {(deleteState?.kind === "error" || deleteState?.kind === "verify" || deleteState?.kind === "unavailable") && (
            <div className={`${feedback.panel} ${styles.error}`}>
              <p role="alert">{deleteState.message} {deletion.dirty && "작성한 내용은 이 화면에 남아 있어요."}</p>
              {deleteState.signIn && <Link className={paperButton.secondary} href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>}
              {deleteState.kind === "verify" && (
                <button className={paperButton.primary} type="button" onClick={deletion.onVerify}>결과 다시 확인</button>
              )}
            </div>
          )}
        </div>

        <dialog className={paperDialog.dialog} ref={deleteDialog} aria-labelledby="delete-title" aria-describedby="delete-description">
          <h2 id="delete-title">카드를 삭제할까요?</h2>
          <div id="delete-description">
            <CardDeleteDetails title={deletion.cardTitle} hasDraft={deletion.dirty} />
          </div>
          <form method="dialog" className={paperDialog.actions}>
            <button className={paperButton.secondary} type="submit" autoFocus>계속 편집</button>
            <button className={paperButton.danger} type="button" onClick={deletion.onConfirm}>카드 삭제</button>
          </form>
        </dialog>

        <dialog className={paperDialog.dialog} ref={leaveDialog} aria-labelledby="leave-title" aria-describedby="leave-description">
          <h2 id="leave-title">변경사항을 저장하지 않고 나갈까요?</h2>
          <p id="leave-description" className={paperDialog.context}>지금까지 입력한 내용은 사라져요.</p>
          <form method="dialog" className={`${paperDialog.actions} ${paperDialog.stackedActions}`}>
            <button className={paperButton.primary} type="submit">계속 편집</button>
            <button className={paperButton.secondary} type="button" onClick={onDiscard}>저장하지 않고 나가기</button>
          </form>
        </dialog>
      </div>
    </CardEditorShell>
  );
}
