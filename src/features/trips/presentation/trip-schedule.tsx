import Link from "next/link";
import { useEffect, useRef } from "react";
import type { TripCard } from "@/types/trip";
import { daysPerPage, tripDayPage, type TripDays } from "../trip-days";
import type { ScheduleFocus } from "../workspace-types";
import { CardActions } from "./card-actions";
import styles from "./trip-schedule.module.css";

export function DaysPagination({ count, page, onChange }: {
  count: number; page: number; onChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(count / daysPerPage);
  if (pageCount <= 1) return null;
  return (
    <nav className={styles.pagination} aria-label="여행 날짜 목록">
      <button type="button" disabled={page === 0} onClick={() => onChange(page - 1)}>이전 날짜</button>
      <span>DAY {page * daysPerPage + 1}–{Math.min((page + 1) * daysPerPage, count)}</span>
      <button type="button" disabled={page >= pageCount - 1} onClick={() => onChange(page + 1)}>다음 날짜</button>
    </nav>
  );
}

export function TripSchedule({
  period, cards, page, focusTarget, actionsDisabled, savingReturn, returnNeedsVerification,
  onPageChange, onOpenPeriod, onMoveCard, onReturnCard,
}: {
  period: TripDays | null;
  cards: TripCard[];
  page: number;
  focusTarget: ScheduleFocus | null;
  actionsDisabled: boolean;
  savingReturn: boolean;
  returnNeedsVerification: boolean;
  onPageChange: (page: number) => void;
  onOpenPeriod: (trigger: HTMLButtonElement) => void;
  onMoveCard: (card: TripCard, trigger: HTMLElement) => void;
  onReturnCard: (card: TripCard) => void;
}) {
  const movedCard = useRef<HTMLLIElement>(null);
  const originalDay = useRef<HTMLHeadingElement>(null);
  const periodAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!focusTarget || savingReturn) return;
    if ("cardId" in focusTarget) movedCard.current?.focus();
    else (originalDay.current ?? periodAction.current)?.focus();
  }, [focusTarget, savingReturn]);

  if (!period) {
    return (
      <div className={styles.unset}>
        <h2>여행 날짜가 아직 없어요</h2>
        <p>여행 기간을 정하면 날짜별 일정을 볼 수 있어요.</p>
        <button type="button" className={styles.setPeriod} ref={periodAction} disabled={actionsDisabled || savingReturn}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 날짜 설정</button>
      </div>
    );
  }

  const visiblePage = Math.min(page, Math.ceil(period.count / daysPerPage) - 1);
  return (
    <div className={styles.schedule}>
      <div className={styles.scheduleActions}>
        <button type="button" className={styles.setPeriod} ref={periodAction} disabled={actionsDisabled || savingReturn}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 기간 변경</button>
      </div>
      <DaysPagination count={period.count} page={visiblePage} onChange={onPageChange} />
      {tripDayPage(period, visiblePage).map((day) => {
        const dayCards = cards.filter(({ scheduledDate }) => scheduledDate === day.date);
        return (
          <section key={day.date} className={styles.day} aria-labelledby={`day-${day.date}`}>
            <div className={styles.dayHeading}>
              <h2 id={`day-${day.date}`} tabIndex={-1}
                ref={focusTarget && "date" in focusTarget && focusTarget.date === day.date ? originalDay : undefined}>
                <span>DAY {day.number}</span><time dateTime={day.date}>{day.label}</time>
              </h2>
              <span>{dayCards.length}개</span>
            </div>
            {dayCards.length ? (
              <ul className={styles.cards}>
                {dayCards.map((card) => (
                  <li key={card.id} className={styles.card} tabIndex={-1}
                    ref={focusTarget && "cardId" in focusTarget && focusTarget.cardId === card.id ? movedCard : undefined}>
                    <div>
                      <strong>{card.title}</strong>
                      {card.content && <p>{card.content}</p>}
                      {card.links.length > 0 && <p>참고 링크 {card.links.length}개</p>}
                    </div>
                    {!actionsDisabled && (
                      <CardActions title={card.title} actions={[
                        { label: "날짜 변경", disabled: savingReturn, onSelect: (trigger) => onMoveCard(card, trigger) },
                        { label: "여행 노트로 돌리기", disabled: savingReturn || returnNeedsVerification, onSelect: () => onReturnCard(card) },
                      ]} />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.empty}>
                <strong>아직 배치한 카드가 없어요.</strong>
                <p>여행 노트에서 카드를 배치할 수 있어요.</p>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function ReturnCardFeedback({ busy, message, signIn, retryLabel, retryDisabled, onRetry }: {
  busy: boolean;
  message?: string;
  signIn?: boolean;
  retryLabel?: string;
  retryDisabled: boolean;
  onRetry: () => void;
}) {
  const alert = useRef<HTMLParagraphElement>(null);
  const retry = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!message || busy) return;
    if (retry.current && !retry.current.disabled) retry.current.focus();
    else alert.current?.focus();
  }, [busy, message, retryLabel]);

  if (busy) return <p className={styles.periodNotice} role="status">카드 이동 상태를 확인 중이에요…</p>;
  if (!message) return null;

  return (
    <div className={`${styles.periodNotice} ${styles.returnFeedback}`}>
      <p ref={alert} tabIndex={-1} role="alert">{message}</p>
      {signIn && <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>}
      {retryLabel && (
        <button type="button" className={styles.secondary} ref={retry}
          disabled={retryDisabled} onClick={onRetry}>{retryLabel}</button>
      )}
    </div>
  );
}
