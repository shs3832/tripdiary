import { useEffect, useRef } from "react";
import type { TripCard } from "@/types/trip";
import { daysPerPage, tripDayPage, type TripDays } from "../trip-days";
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
  period, cards, page, focusCard, actionsDisabled, onPageChange, onOpenPeriod, onMoveCard,
}: {
  period: TripDays | null;
  cards: TripCard[];
  page: number;
  focusCard: { id: string } | null;
  actionsDisabled: boolean;
  onPageChange: (page: number) => void;
  onOpenPeriod: (trigger: HTMLButtonElement) => void;
  onMoveCard: (card: TripCard, trigger: HTMLElement) => void;
}) {
  const movedCard = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focusCard) movedCard.current?.focus();
  }, [focusCard]);

  if (!period) {
    return (
      <div className={styles.unset}>
        <h2>여행 날짜가 아직 없어요</h2>
        <p>여행 기간을 정하면 날짜별 일정을 볼 수 있어요.</p>
        <button type="button" className={styles.setPeriod} disabled={actionsDisabled}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 날짜 설정</button>
      </div>
    );
  }

  const visiblePage = Math.min(page, Math.ceil(period.count / daysPerPage) - 1);
  return (
    <div className={styles.schedule}>
      <div className={styles.scheduleActions}>
        <button type="button" className={styles.setPeriod} disabled={actionsDisabled}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 기간 변경</button>
      </div>
      <DaysPagination count={period.count} page={visiblePage} onChange={onPageChange} />
      {tripDayPage(period, visiblePage).map((day) => {
        const dayCards = cards.filter(({ scheduledDate }) => scheduledDate === day.date);
        return (
          <section key={day.date} className={styles.day} aria-labelledby={`day-${day.date}`}>
            <div className={styles.dayHeading}>
              <h2 id={`day-${day.date}`}>
                <span>DAY {day.number}</span><time dateTime={day.date}>{day.label}</time>
              </h2>
              <span>{dayCards.length}개</span>
            </div>
            {dayCards.length ? (
              <ul className={styles.cards}>
                {dayCards.map((card) => (
                  <li key={card.id} className={styles.card} tabIndex={-1}
                    ref={card.id === focusCard?.id ? movedCard : undefined}>
                    <div>
                      <strong>{card.title}</strong>
                      {card.content && <p>{card.content}</p>}
                      {card.links.length > 0 && <p>참고 링크 {card.links.length}개</p>}
                    </div>
                    {!actionsDisabled && (
                      <CardActions title={card.title} label="날짜 변경" onAction={(trigger) => onMoveCard(card, trigger)} />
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
