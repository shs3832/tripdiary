import Image from "next/image";
import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react";
import { PaperButton, PaperButtonIcon, PaperButtonLink } from "@/components/paper-button";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { PaperIllustration } from "@/components/paper-illustration";
import { PaperInlineNotice } from "@/components/paper-inline-notice";
import feedback from "@/components/paper-feedback.module.css";
import { PaperPageState } from "@/components/paper-page-state";
import paperField from "@/components/paper-text-field.module.css";
import { PaperTextarea, PaperTextField } from "@/components/paper-text-field";
import { cardLinkHostname, type CardLinkDraft } from "../card-links";
import type { CardLink, TripCard } from "@/types/trip";
import type { CardDeleteState, CardEditNotice } from "../workspace-types";
import { formatTripDay, formatTripWeekday } from "../trip-days";
import { CardDeleteDetails, deletionTitle } from "./trip-delete-warning";
import { TripSignInLink } from "./trip-sign-in-link";
import styles from "./card-editor.module.css";
import { PaperTripFormPage } from "./paper-trip-header";
import layout from "./paper-trip-layout.module.css";

function CardEditorShell({ back, logout, children }: {
  back: ReactNode;
  logout?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PaperTripFormPage back={back} logout={logout}
      heading={<h1>노트 편집</h1>}>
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
      {status === "loading" ? <PaperPageState loading message="노트를 불러오는 중…" /> : (
        <PaperPageState message={message}
          illustration={status === "not-found" ? <PaperIllustration name="not-found" /> : undefined}>
          {onRetry && <PaperButton onClick={onRetry}>다시 시도</PaperButton>}
          {status === "not-found" && <PaperButtonLink href="/trips">내 여행으로</PaperButtonLink>}
        </PaperPageState>
      )}
    </CardEditorShell>
  );
}

type CardEditorViewProps = {
  tripTitle: string;
  scheduledDate: string | null;
  scheduledDay: number | null;
  backLabel: string;
  title: string;
  content: string;
  links: CardLinkDraft[];
  savedLinks: CardLink[];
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

function LatestCardReview({ card, title, content, message, recreatesLink, onReview }: {
  card: TripCard;
  title?: string;
  content?: string;
  message: string;
  recreatesLink?: boolean;
  onReview: () => void;
}) {
  const heading = useId();
  return (
    <section className={`${feedback.panel} ${styles.review}`} aria-labelledby={heading}>
      <h2 id={heading}>{title !== undefined ? "다른 곳에서 노트를 수정했습니다" : "최신 저장 내용"}</h2>
      <p role="alert">{message}</p>
      <dl>
        {title !== undefined && title !== card.title && <><dt>내 제목</dt><dd>{title}</dd></>}
        <dt>최신 제목</dt><dd>{card.title}</dd>
        {content !== undefined && content !== (card.content ?? "") && <><dt>내 메모</dt><dd>{content || "메모 없음"}</dd></>}
        <dt>최신 메모</dt><dd>{card.content ?? "메모 없음"}</dd>
        <dt>링크</dt>
        <dd>
          {card.links.length ? (
            <ul>
              {card.links.map((link) => (
                <li key={link.id}>{link.label ? `${link.label} · ${link.url}` : link.url}</li>
              ))}
            </ul>
          ) : "링크 없음"}
        </dd>
      </dl>
      {recreatesLink && <p>다른 곳에서 삭제된 링크를 수정했습니다. 수정한 링크는 새 링크로 저장됩니다.</p>}
      <PaperButton onClick={onReview}>최신 내용 확인</PaperButton>
    </section>
  );
}

export function CardEditorView({
  tripTitle, scheduledDate, scheduledDay, backLabel, title, content, links, savedLinks,
  notice, reviewRecreatesLink, busy, editingLocked, canSave, savePending, saveLabel,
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
  const openableLinks = savedLinks.filter(({ url }) => cardLinkHostname(url));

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
    >
      <div className={styles.tripContext}>
        <span className={styles.contextCover}>
          <Image src="/paper/clay-diary.png" alt="" width={36} height={36} />
        </span>
        <div>
          <strong>{tripTitle}</strong>
          <p>
            {scheduledDay !== null && <span className={styles.contextDay}>{scheduledDay}일차</span>}
            {scheduledDate ? (
              <time dateTime={scheduledDate}>{formatTripDay(scheduledDate)} ({formatTripWeekday(scheduledDate, "short")})</time>
            ) : "날짜 미정"}
          </p>
        </div>
      </div>
      <form className={styles.form} aria-busy={savePending || undefined} onSubmit={(event) => { event.preventDefault(); void onSave(); }}>
        <PaperTextarea id="card-title" label="제목" className={styles.title} rows={1}
          value={title} readOnly={editingLocked} required
          error={titleInvalid ? notice.message : undefined}
          onChange={onTitleChange} />
        <PaperTextarea id="card-content" label="메모" className={styles.description}
          value={content} readOnly={editingLocked}
          error={contentInvalid ? notice.message : undefined}
          onChange={onContentChange} />
        <fieldset className={styles.links}>
          <legend className={paperField.label}>링크</legend>
          {links.map((link, index) => {
            const number = index + 1;
            const hasError = linkError?.index === index;
            return (
              <fieldset className={styles.linkRow} key={link.key} aria-label={`링크 ${number}`}>
                {links.length > 1 && <legend>링크 {number}</legend>}
                <PaperTextField id={`link-url-${number}`} label="URL" ref={hasError ? invalidLink : undefined}
                  inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
                  autoFocus={link.key.startsWith("new-link-") && !link.url}
                  value={link.url} readOnly={editingLocked} aria-required="true"
                  error={hasError ? linkError.message : undefined} placeholder="https://example.com"
                  onChange={(value) => onLinkChange(link.key, "url", value)} />
                <PaperTextField id={`link-label-${number}`} label="링크 이름" value={link.label}
                  readOnly={editingLocked} onChange={(value) => onLinkChange(link.key, "label", value)} />
                <div className={styles.linkActions}>
                  <button className={`${styles.textAction} ${styles.removeLink}`} type="button" disabled={editingLocked}
                    aria-label={`링크 ${number} 삭제`} onClick={() => onRemoveLink(link.key)}>링크 삭제</button>
                </div>
              </fieldset>
            );
          })}
          <button className={styles.textAction} type="button" disabled={editingLocked} onClick={onAddLink}>
            <PaperButtonIcon name="plus" />
            링크 추가
          </button>
        </fieldset>
        {notice?.kind === "input" && !linkError && !titleInvalid && !contentInvalid && (
          <p className={styles.error} role="alert">{notice.message}</p>
        )}
        {notice && notice.kind !== "review" && notice.kind !== "input" && (
          <PaperInlineNotice message={notice.kind === "login" || notice.kind === "verify" ? (
            <>
              <strong>{notice.kind === "login" || (notice.kind === "verify" && notice.signIn)
                ? "로그인이 만료됐습니다." : "저장 여부를 확인하지 못했습니다."}</strong>
              <span>작성한 내용은 이 화면에 남아 있습니다.</span>
            </>
          ) : notice.message} className={notice.kind === "login" || notice.kind === "verify" ? styles.recovery : styles.error}>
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
          <LatestCardReview card={notice.latest.card} title={title} content={content}
            recreatesLink={reviewRecreatesLink} onReview={onReview}
            message="작성 중인 내용과 최신 저장 내용을 비교해 주세요." />
        )}
        <PaperButton disabled={!canSave} loading={savePending} type="submit">
          {saveLabel}
        </PaperButton>
      </form>
      <span className="visually-hidden" role="status">{savePending ? saveLabel : null}</span>

      {openableLinks.length > 0 && (
        <section className={styles.savedLinks} aria-labelledby="saved-links-title">
          <h2 id="saved-links-title">저장된 링크</h2>
          <ul>
            {openableLinks.map(({ id, url, label }) => (
              <li key={id}>
                <a href={url.trim()} target="_blank" rel="noopener noreferrer">
                  <PaperButtonIcon className={styles.linkIcon} />
                  {label || cardLinkHostname(url)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={styles.deleteSection}>
        <button className={`${styles.textAction} ${styles.deleteTrigger}`} type="button" disabled={!deletion.canDelete}
          onClick={() => deleteDialog.current?.showModal()}>
          노트 삭제
        </button>
        {(deleteState?.kind === "deleting" || deleteState?.kind === "checking") && (
          <p className={styles.hint} role="status">
            {deleteState.kind === "deleting" ? "삭제 중" : "삭제 결과 확인 중"}
          </p>
        )}
        {deleteState?.kind === "review" && (
          <LatestCardReview card={deleteState.latest.card} recreatesLink={reviewRecreatesLink} onReview={onReview}
            message="여행 정보가 변경됐습니다. 최신 노트 내용을 확인해 주세요." />
        )}
        {(deleteState?.kind === "error" || deleteState?.kind === "verify" || deleteState?.kind === "unavailable") && (
          <PaperInlineNotice className={styles.error}
            message={<>{deleteState.message} {deletion.dirty && "작성한 내용은 이 화면에 남아 있습니다."}</>}>
            {deleteState.signIn && <TripSignInLink variant="secondary" />}
            {deleteState.kind === "verify" && (
              <PaperButton onClick={deletion.onVerify}>결과 다시 확인</PaperButton>
            )}
          </PaperInlineNotice>
        )}
      </div>

      <PaperConfirmDialog ref={deleteDialog} title={deletionTitle(deletion.cardTitle)} destructive
        description={<CardDeleteDetails hasDraft={deletion.dirty} />}
        cancelLabel="취소" cancelAutoFocus confirmLabel="노트 삭제" onConfirm={deletion.onConfirm} />
      <PaperConfirmDialog ref={leaveDialog} title="저장하지 않고 나가시겠습니까?"
        description="저장하지 않은 내용은 사라집니다."
        cancelLabel="계속 편집" confirmLabel="저장하지 않고 나가기" onConfirm={onDiscard} />
    </CardEditorShell>
  );
}
