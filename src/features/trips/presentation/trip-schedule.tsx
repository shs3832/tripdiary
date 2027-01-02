import Link from "next/link";
import { useEffect, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import { PaperIllustration } from "@/components/paper-illustration";
import type { TripCard } from "@/types/trip";
import { daysPerPage, formatTripWeekday, tripDayPage, type TripDays } from "../trip-days";
import type { ScheduleFocus } from "../workspace-types";
import { CardActions } from "./card-actions";
import { TripSignInLink } from "./trip-sign-in-link";
import { DaysPagination } from "./days-pagination";
import { schedulePreview } from "./schedule-preview";
import { TripCardPreview } from "./trip-card-preview";
import styles from "./trip-schedule.module.css";
import type { WorkspaceCardDrag } from "./use-workspace-card-drag";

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
        <PaperIllustration name="no-schedule" />
        <DayHeading>여행 기간이 아직 정해지지 않았습니다.</DayHeading>
        <PaperButton ref={periodAction} disabled={actionsDisabled || savingPlacement}
          onClick={(event) => onOpenPeriod(event.currentTarget)}>여행 기간 설정</PaperButton>
      </div>
    );
  }

  const visiblePage = Math.min(page, Math.ceil(period.count / daysPerPage) - 1);
  return (
    <div className={`${styles.schedule} ${desktop ? styles.desktopSchedule : ""}`}>
      <DaysPagination count={period.count} page={visiblePage} disabled={savingPlacement} onChange={onPageChange} />
      {tripDayPage(period, visiblePage).map((day) => {
        const dayCards = cards.filter(({ scheduledDate }) => scheduledDate === day.date);
        const preview = drag.target?.kind === "reorder" && drag.activeCard?.scheduledDate === day.date
          ? schedulePreview(dayCards, drag.activeCard.id, drag.target.beforeCardId) : null;
        const weekday = formatTripWeekday(day.date, desktop ? "long" : "short");
        return (
          <section key={day.date} className={styles.day} aria-labelledby={`day-${day.date}`}
            data-drop-active={drag.target?.kind === "move" && drag.target.date === day.date || undefined}
            data-drop-date={day.date}>
            <div className={styles.dayHeading}>
              <DayHeading id={`day-${day.date}`} tabIndex={-1}
                ref={focusTarget && "date" in focusTarget && focusTarget.date === day.date ? originalDay : undefined}>
                <span className={styles.dayLabel}>{day.number}일차</span>
                <time dateTime={day.date}>{day.label} {desktop ? weekday : `(${weekday})`}</time>
              </DayHeading>
              {desktop && dayCards.length > 0 && <span className={styles.dayCardCount}>{dayCards.length}개</span>}
            </div>
            {dayCards.length ? (
              <ul className={styles.cards} role="list" data-scheduled-cards>
                {dayCards.map((card, index) => {
                  const position = preview?.get(card.id) ?? index;
                  const dragging = drag.activeCard?.id === card.id;
                  const content = <TripCardPreview card={card} scheduled />;
                  const handle = !actionsDisabled && (desktop || dayCards.length > 1) && (
                    <span className={styles.dragHandle} data-enabled={drag.enabled} aria-hidden="true"
                      onPointerDown={(event) => drag.start(event, card)} />
                  );
                  return (
                    <li key={card.id} className={styles.card} tabIndex={-1}
                      data-card-id={card.id} data-dragging={dragging || undefined}
                      data-last={position === dayCards.length - 1 || undefined}
                      data-placeholder={dragging && preview ? true : undefined}
                      style={preview ? { order: position } : undefined}
                      ref={focusTarget && "cardId" in focusTarget && focusTarget.cardId === card.id ? movedCard : undefined}>
                      <span className={styles.timelineMarker} aria-hidden="true" />
                      <div className={styles.rowBody}>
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
                              { label: "노트로 이동", iconClassName: styles.returnToNotesIcon,
                                disabled: !canReorder, onSelect: () => onReturnCard(card) },
                              { label: "위로 이동", iconClassName: styles.moveUpIcon, disabled: !canReorder || index === 0,
                                onSelect: () => onReorderCard(card, dayCards[index - 1].id) },
                              { label: "아래로 이동", iconClassName: styles.moveDownIcon, disabled: !canReorder || index === dayCards.length - 1,
                                onSelect: () => onReorderCard(card, dayCards[index + 2]?.id ?? null) },
                            ]} />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.empty}>
                {desktop && drag.activeCard ? "여기로 끌어 이동" : "일정 없음"}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function ScheduleCardFeedback({ progress, message, signIn, retryLabel, retryDisabled, onRetry }: {
  progress: "saving" | "checking" | null;
  message?: string;
  signIn?: boolean;
  retryLabel?: string;
  retryDisabled: boolean;
  onRetry: () => void;
}) {
  const alert = useRef<HTMLParagraphElement>(null);
  const retry = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!message || progress) return;
    if (retry.current && !retry.current.disabled) retry.current.focus();
    else alert.current?.focus();
  }, [progress, message, retryLabel]);

  if (progress) return (
    <p className={styles.periodNotice} role="status">{progress === "checking" ? "이동 결과 확인 중" : "저장 중"}</p>
  );
  if (!message) return null;

  return (
    <div className={`${styles.periodNotice} ${styles.scheduleFeedback}`}>
      <p ref={alert} tabIndex={-1} role="alert">{message}</p>
      {signIn && <TripSignInLink />}
      {retryLabel && (
        <PaperButton variant="secondary" ref={retry}
          disabled={retryDisabled} onClick={onRetry}>{retryLabel}</PaperButton>
      )}
    </div>
  );
}
