import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react";
import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { PaperIllustration } from "@/components/paper-illustration";
import { PaperInlineNotice } from "@/components/paper-inline-notice";
import feedback from "@/components/paper-feedback.module.css";
import { PaperPageState } from "@/components/paper-page-state";
import paperField from "@/components/paper-text-field.module.css";
import { PaperTextarea, PaperTextField } from "@/components/paper-text-field";
import { cardLinkHostname, type CardLinkDraft } from "../card-links";
import type { TripCard } from "@/types/trip";
import type { CardDeleteState, CardEditNotice } from "../workspace-types";
import { CardDeleteDetails } from "./trip-delete-warning";
import { TripSignInLink } from "./trip-sign-in-link";
import styles from "./card-editor.module.css";
import { PaperTripFormPage } from "./paper-trip-header";
import layout from "./paper-trip-layout.module.css";

function CardEditorShell({ back, logout, context, children }: {
  back: ReactNode;
  logout?: ReactNode;
  context?: string;
  children: ReactNode;
}) {
  return (
    <PaperTripFormPage back={back} logout={logout}
      heading={<><h1>카드 편집</h1>{context && <p className={styles.context}>{context}</p>}</>}>
      {children}
    </PaperTripFormPage>
  );
}

export function CardEditorStatus({ workspaceHref, backLabel, status, message, onRetry }: {
  workspaceHref: string;
  backLabel: string;
  status: "loading" | "error" | "not-found";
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
      {status === "loading" ? <PaperPageState loading message="카드를 불러오는 중…" /> : (
        <PaperPageState message={message}
          illustration={status === "not-found" ? <PaperIllustration name="not-found" /> : undefined}>
          {onRetry && <PaperButton onClick={onRetry}>다시 시도</PaperButton>}
        </PaperPageState>
      )}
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

function LatestCardReview({ card, message, recreatesLink, onReview }: {
  card: TripCard;
  message: string;
  recreatesLink?: boolean;
  onReview: () => void;
}) {
  const heading = useId();
  return (
    <section className={`${feedback.panel} ${styles.review}`} aria-labelledby={heading}>
      <h2 id={heading}>최신 저장 내용</h2>
      <p role="alert">{message}</p>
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
      {recreatesLink && <p>다른 곳에서 삭제된 링크가 이 화면에서 수정됐어요. 수정한 링크는 새 링크로 저장돼요.</p>}
      <PaperButton onClick={onReview}>최신 내용 확인했어요</PaperButton>
    </section>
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
  const titleInvalid = notice?.kind === "input" && notice.field === "title";
  const contentInvalid = notice?.kind === "input" && notice.field === "content";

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
      <form className={styles.form} aria-busy={savePending || undefined} onSubmit={(event) => { event.preventDefault(); void onSave(); }}>
        <PaperTextarea id="card-title" label="카드 제목" className={styles.title} rows={1}
          value={title} readOnly={editingLocked} required hint="여행 노트와 일정에 표시되는 제목이에요."
          aria-invalid={titleInvalid || undefined} aria-describedby={titleInvalid ? "edit-error" : undefined}
          onChange={onTitleChange} />
        <PaperTextarea id="card-content" label="내용 (선택)" className={styles.description}
          value={content} readOnly={editingLocked}
          aria-invalid={contentInvalid || undefined} aria-describedby={contentInvalid ? "edit-error" : undefined}
          onChange={onContentChange} />
        <fieldset className={styles.links}>
          <legend className={paperField.label}>참고 링크 (선택)</legend>
          {links.map((link, index) => {
            const number = index + 1;
            const hasError = linkError?.index === index;
            const hostname = cardLinkHostname(link.url);
            return (
              <fieldset className={styles.linkRow} key={link.key} aria-label={`참고 링크 ${number}`}>
                {links.length > 1 && <legend>링크 {number}</legend>}
                <PaperTextField id={`link-url-${number}`} label="URL" ref={hasError ? invalidLink : undefined}
                  inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
                  autoFocus={link.key.startsWith("new-link-") && !link.url}
                  value={link.url} readOnly={editingLocked} aria-required="true"
                  error={hasError ? linkError.message : undefined} placeholder="https://example.com"
                  onChange={(value) => onLinkChange(link.key, "url", value)} />
                <PaperTextField id={`link-label-${number}`} label="표시 이름 (선택)" value={link.label}
                  readOnly={editingLocked} onChange={(value) => onLinkChange(link.key, "label", value)} />
                <div className={styles.linkActions}>
                  {hostname && (
                    <a href={link.url.trim()} target="_blank" rel="noopener noreferrer">
                      <PaperButtonIcon className={styles.linkIcon} />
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
            <PaperButtonIcon name="plus" />
            참고 링크 추가
          </button>
        </fieldset>
        {notice?.kind === "input" && !linkError && (
          <p className={styles.error} id="edit-error" role="alert">{notice.message}</p>
        )}
        {notice && notice.kind !== "review" && notice.kind !== "input" && (
          <PaperInlineNotice message={notice.message} className={styles.error}>
            {(notice.kind === "login" || (notice.kind === "verify" && notice.signIn)) && (
              <TripSignInLink variant="secondary" />
            )}
            {notice.kind === "verify" && (
              <PaperButton disabled={busy} onClick={onVerify}>
                저장 상태 다시 확인
              </PaperButton>
            )}
          </PaperInlineNotice>
        )}
        {notice?.kind === "review" && (
          <LatestCardReview card={notice.latest.card} recreatesLink={reviewRecreatesLink} onReview={onReview}
            message="이 여행이 다른 곳에서 변경됐어요. 아래 내용과 작성 중인 입력을 확인해 주세요." />
        )}
        <PaperButton disabled={!canSave} loading={savePending} type="submit">
          {saveLabel}
        </PaperButton>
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
          <LatestCardReview card={deleteState.latest.card} recreatesLink={reviewRecreatesLink} onReview={onReview}
            message="여행 정보가 바뀌었어요. 최신 카드 내용을 확인해 주세요." />
        )}
        {(deleteState?.kind === "error" || deleteState?.kind === "verify" || deleteState?.kind === "unavailable") && (
          <PaperInlineNotice className={styles.error}
            message={<>{deleteState.message} {deletion.dirty && "작성한 내용은 이 화면에 남아 있어요."}</>}>
            {deleteState.signIn && <TripSignInLink variant="secondary" />}
            {deleteState.kind === "verify" && (
              <PaperButton onClick={deletion.onVerify}>결과 다시 확인</PaperButton>
            )}
          </PaperInlineNotice>
        )}
      </div>

      <PaperConfirmDialog ref={deleteDialog} title="카드를 삭제할까요?" destructive
        description={<CardDeleteDetails title={deletion.cardTitle} hasDraft={deletion.dirty} />}
        cancelLabel="계속 편집" cancelAutoFocus confirmLabel="카드 삭제" onConfirm={deletion.onConfirm} />
      <PaperConfirmDialog ref={leaveDialog} title="변경사항을 저장하지 않고 나갈까요?"
        description="지금까지 입력한 내용은 사라져요."
        cancelLabel="계속 편집" confirmLabel="저장하지 않고 나가기" onConfirm={onDiscard} />
    </CardEditorShell>
  );
}
