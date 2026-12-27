import Link from "next/link";
import { useEffect, useRef } from "react";
import paperButton from "@/components/paper-button.module.css";
import type { TripCard } from "@/types/trip";
import { daysPerPage, formatTripWeekday, tripDayPage, type TripDays } from "../trip-days";
import type { ScheduleFocus } from "../workspace-types";
import { CardActions } from "./card-actions";
import styles from "./trip-schedule.module.css";
import type { WorkspaceCardDrag } from "./use-workspace-card-drag";

export function DaysPagination({ count, page, disabled, onChange }: {
  count: number; page: number; disabled?: boolean; onChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(count / daysPerPage);
  if (pageCount <= 1) return null;
  return (
    <nav className={styles.pagination} aria-label="여행 날짜 목록">
      <button type="button" className={`${paperButton.secondary} ${styles.paginationButton}`}
        disabled={disabled || page === 0} onClick={() => onChange(page - 1)}>
        <span className={`${paperButton.icon} ${styles.previousDatesIcon}`} aria-hidden="true" />
        이전 날짜
      </button>
      <span>DAY {page * daysPerPage + 1}–{Math.min((page + 1) * daysPerPage, count)}</span>
      <button type="button" className={`${paperButton.secondary} ${styles.paginationButton}`}
        disabled={disabled || page >= pageCount - 1} onClick={() => onChange(page + 1)}>
        다음 날짜
        <span className={`${paperButton.icon} ${styles.nextDatesIcon}`} aria-hidden="true" />
      </button>
    </nav>
  );
}

export function TripSchedule({
  period, cards, desktop, drag, page, focusTarget, actionsDisabled, savingPlacement, placementNeedsVerification,
  editCard, onPageChange, onOpenPeriod, onMoveCard, onReturnCard, onReorderCard, onDeleteCard,
}: {
  period: TripDays | null;
  cards: TripCard[];
  desktop: boolean;
  drag: WorkspaceCardDrag;
  page: number;
  focusTarget: ScheduleFocus | null;
  actionsDisabled: boolean;
  savingPlacement: boolean;
  placementNeedsVerification: boolean;
  editCard?: { tripHref: string; onOpen: (card: TripCard) => void };
  onPageChange: (page: number) => void;
  onOpenPeriod: (trigger: HTMLButtonElement) => void;
  onMoveCard: (card: TripCard, trigger: HTMLElement) => void;
  onDeleteCard?: (card: TripCard, trigger: HTMLElement) => void;
  onReturnCard: (card: TripCard) => void;
  onReorderCard: (card: TripCard, beforeCardId: string | null) => void;
}) {
  const canReorder = !actionsDisabled && !savingPlacement && !placementNeedsVerification;
  const DayHeading = desktop ? "h3" : "h2";
  const movedCard = useRef<HTMLLIElement>(null);
  const originalDay = useRef<HTMLHeadingElement>(null);
  const periodAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!focusTarget || savingPlacement) return;
    if ("cardId" in focusTarget) movedCard.current?.focus();
    else (originalDay.current ?? periodAction.current)?.focus();
  }, [focusTarget, savingPlacement]);

  if (!period) {
    return (
      <div className={styles.unset}>
        <span className={styles.unsetIcon} aria-hidden="true" />
        <DayHeading>여행 날짜가 아직 없어요</DayHeading>
        <p>여행 기간을 정하면 날짜별 일정을 볼 수 있어요.</p>
        <button type="button" className={paperButton.primary} ref={periodAction} disabled={actionsDisabled || savingPlacement}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 날짜 설정</button>
      </div>
    );
  }

  const visiblePage = Math.min(page, Math.ceil(period.count / daysPerPage) - 1);
  return (
    <div className={`${styles.schedule} ${desktop ? styles.desktopSchedule : ""}`}>
      {!desktop && <div className={styles.scheduleActions}>
        <button type="button" className={`${paperButton.secondary} ${styles.periodControl}`} ref={periodAction}
          disabled={actionsDisabled || savingPlacement} onClick={(event) => onOpenPeriod(event.currentTarget)}>
          <span className={`${paperButton.icon} ${styles.periodIcon}`} aria-hidden="true" />
          여행 기간 변경
        </button>
      </div>}
      <DaysPagination count={period.count} page={visiblePage} disabled={savingPlacement} onChange={onPageChange} />
      {tripDayPage(period, visiblePage).map((day) => {
        const dayCards = cards.filter(({ scheduledDate }) => scheduledDate === day.date);
        const weekday = formatTripWeekday(day.date, desktop ? "long" : "short");
        return (
          <section key={day.date} className={styles.day} aria-labelledby={`day-${day.date}`}
            data-drop-active={drag.target?.kind === "move" && drag.target.date === day.date || undefined}
            {...drag.dropArea(day.date, dayCards)}>
            <div className={styles.dayHeading}>
              <DayHeading id={`day-${day.date}`} tabIndex={-1}
                ref={focusTarget && "date" in focusTarget && focusTarget.date === day.date ? originalDay : undefined}>
                <span className={styles.dayLabel}>DAY {day.number}</span>
                <time dateTime={day.date}>{day.label} {desktop ? weekday : `(${weekday})`}</time>
              </DayHeading>
              <span className={styles.dayCardCount}>{dayCards.length}개</span>
            </div>
            {dayCards.length ? (
              <ul className={styles.cards} role="list" data-scheduled-cards>
                {dayCards.map((card, index) => {
                  const content = (
                    <>
                      <strong className={styles.cardTitle}>{card.title}</strong>
                      {card.content && <p className={styles.cardMemo}>{card.content}</p>}
                      {card.links.length > 0 && <span className={styles.linkCount}>참고 링크 {card.links.length}개</span>}
                    </>
                  );
                  const handle = !actionsDisabled && (desktop || dayCards.length > 1) && (
                    <span className={styles.dragHandle} draggable={drag.enabled} aria-hidden="true"
                      title={desktop ? "끌어서 카드 이동" : "끌어서 순서 변경"}
                      onDragStart={(event) => drag.start(event, card)} onDragEnd={drag.end} />
                  );
                  return (
                    <li key={card.id} className={styles.card} tabIndex={-1}
                      data-drop-edge={drag.target?.kind === "reorder" && drag.target.cardId === card.id ? drag.target.edge : undefined}
                      ref={focusTarget && "cardId" in focusTarget && focusTarget.cardId === card.id ? movedCard : undefined}>
                      <span className={styles.timelineMarker} aria-hidden="true" />
                      {desktop && handle}
                      {editCard ? (
                        <Link className={styles.cardContent} href={`${editCard.tripHref}/cards/${encodeURIComponent(card.id)}/edit`}
                          onNavigate={() => editCard.onOpen(card)}>
                          {content}
                        </Link>
                      ) : <div className={styles.cardContent}>{content}</div>}
                      {!actionsDisabled && (
                        <div className={styles.cardControls}>
                          {!desktop && handle}
                          <CardActions title={card.title} onDelete={onDeleteCard && ((trigger) => onDeleteCard(card, trigger))} actions={[
                            { label: "날짜 변경", iconClassName: styles.moveDateIcon,
                              disabled: savingPlacement, onSelect: (trigger) => onMoveCard(card, trigger) },
                            { label: "여행 노트로 돌리기", iconClassName: styles.returnToNotesIcon,
                              disabled: !canReorder, onSelect: () => onReturnCard(card) },
                            { label: "위로 이동", iconClassName: styles.moveUpIcon, disabled: !canReorder || index === 0,
                              onSelect: () => onReorderCard(card, dayCards[index - 1].id) },
                            { label: "아래로 이동", iconClassName: styles.moveDownIcon, disabled: !canReorder || index === dayCards.length - 1,
                              onSelect: () => onReorderCard(card, dayCards[index + 2]?.id ?? null) },
                          ]} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className={styles.empty}>
                <strong>아직 배치한 카드가 없어요.</strong>
                <p>{desktop ? `여기에 카드를 놓아 DAY ${day.number}에 배치할 수 있어요.` : "여행 노트에서 카드를 배치할 수 있어요."}</p>
              </div>
            )}
          </section>
        );
      })}
      {desktop && <p className={styles.caption}>카드를 옮겨도 제목, 내용, 참고 링크는 그대로 유지돼요.</p>}
    </div>
  );
}

export function ScheduleCardFeedback({ busy, message, signIn, retryLabel, retryDisabled, onRetry }: {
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
    <div className={`${styles.periodNotice} ${styles.scheduleFeedback}`}>
      <p ref={alert} tabIndex={-1} role="alert">{message}</p>
      {signIn && <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>}
      {retryLabel && (
        <button type="button" className={paperButton.secondary} ref={retry}
          disabled={retryDisabled} onClick={onRetry}>{retryLabel}</button>
      )}
    </div>
  );
}
