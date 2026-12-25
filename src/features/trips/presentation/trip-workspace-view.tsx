import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import type { TripCard, TripSummary } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import type { WorkspaceTab } from "../workspace-types";
import { CardActions } from "./card-actions";
import styles from "./trip-page.module.css";
import scheduleStyles from "./trip-schedule.module.css";
import noteStyles from "./trip-workspace.module.css";

type TripWorkspaceViewProps = {
  hidden: boolean;
  trip: TripSummary | null;
  tripHref: string;
  notes: TripCard[];
  load: { missing: boolean; loading: boolean; error: boolean; retry: () => void };
  tabs: {
    selected: WorkspaceTab;
    onChange: (tab: WorkspaceTab) => void;
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  };
  notesTabRef: RefObject<HTMLButtonElement | null>;
  scheduleTabRef: RefObject<HTMLButtonElement | null>;
  actions: {
    onSettings: (trigger: HTMLButtonElement) => void;
    canOpenEditor: boolean;
    canPlace: boolean;
    onOpenEditor: (cardId: string) => void;
    onPlace: (card: TripCard, trigger: HTMLElement) => void;
  };
  placementNotice: string | null;
  workspaceToast: string | null;
  cardAdded: boolean;
  quickCardForm: ReactNode;
  logout: ReactNode;
  schedule: ReactNode;
  placementDialog: ReactNode;
};

export function TripWorkspaceView({
  hidden, trip, tripHref, notes, load, tabs, notesTabRef, scheduleTabRef, actions, placementNotice, workspaceToast, cardAdded,
  quickCardForm, logout, schedule, placementDialog,
}: TripWorkspaceViewProps) {
  return (
    <main className={styles.page} hidden={hidden}>
      <div className={styles.content}>
        <header className={`${styles.header} ${styles.actionHeader}`}>
          <Link href="/trips" className={styles.back}>
            <span className={styles.backIcon} aria-hidden="true" /> 내 여행
          </Link>
          <div className={noteStyles.headerActions}>
            {trip && (
              <button type="button" className={noteStyles.settings} aria-label="여행 설정"
                disabled={!actions.canPlace} onClick={(event) => actions.onSettings(event.currentTarget)}>
                <span>여행 설정</span> ···
              </button>
            )}
            {logout}
          </div>
        </header>
        <h1>{trip?.title ?? "여행 노트"}</h1>
        {load.loading && <p className={styles.message} role="status">여행을 불러오는 중…</p>}
        {load.missing && <p className={styles.message} role="alert">여행을 찾을 수 없어요.</p>}
        {load.error && (
          <div className={styles.message}>
            <p role="alert">여행을 불러오지 못했어요.</p>
            <button type="button" className={styles.retry} onClick={load.retry}>다시 시도</button>
          </div>
        )}
        {trip && (
          <>
            <p className={styles.tripDetails}>
              {trip.destination && <>{trip.destination} · </>}
              {formatTripPeriod(trip.startDate, trip.endDate)}
            </p>
            <div role="tablist" aria-label="여행 작업공간" className={scheduleStyles.tabs}>
              <button type="button" role="tab" id="notes-tab" ref={notesTabRef} aria-controls="notes-panel"
                aria-selected={tabs.selected === "notes"} tabIndex={tabs.selected === "notes" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("notes")}>여행 노트</button>
              <button type="button" role="tab" id="schedule-tab" ref={scheduleTabRef} aria-controls="schedule-panel"
                aria-selected={tabs.selected === "schedule"} tabIndex={tabs.selected === "schedule" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("schedule")}>일정</button>
            </div>
            <section className={noteStyles.notes} id="notes-panel" role="tabpanel" aria-labelledby="notes-tab" hidden={tabs.selected !== "notes"}>
              <h2 id="trip-notes-title" className={noteStyles.heading}>여행 노트</h2>
              {quickCardForm}
              <div className={noteStyles.listHeading}>
                <h3>미배정 노트</h3>
                <span>{notes.length}개</span>
              </div>
              {placementNotice && (
                <p className={scheduleStyles.periodNotice} role="alert">{placementNotice}</p>
              )}
              {notes.length ? (
                <ul className={`${styles.list} ${noteStyles.list}`}>
                  {notes.map((note) => (
                    <li className={`${styles.card} ${noteStyles.card} ${scheduleStyles.note}`} key={note.id}>
                      {actions.canOpenEditor ? (
                        <Link
                          className={noteStyles.cardLink}
                          href={`${tripHref}/cards/${encodeURIComponent(note.id)}/edit`}
                          onNavigate={() => actions.onOpenEditor(note.id)}
                        >
                          {note.title}
                        </Link>
                      ) : <span className={noteStyles.cardLink}>{note.title}</span>}
                      {actions.canPlace && (
                        <CardActions title={note.title} actions={[
                          { label: "일정에 배치", onSelect: (trigger) => actions.onPlace(note, trigger) },
                        ]} />
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className={noteStyles.empty}>
                  <strong>아직 미배정 노트가 없어요</strong>
                  <p>위 입력창에서 첫 카드를 추가해 보세요.</p>
                </div>
              )}
            </section>
            <section id="schedule-panel" role="tabpanel" aria-labelledby="schedule-tab" hidden={tabs.selected !== "schedule"}>
              {schedule}
            </section>
            <div role="status" className={workspaceToast !== null
              ? `${noteStyles.toast} ${scheduleStyles.placementToast}`
              : cardAdded ? noteStyles.toast : undefined}>
              {workspaceToast ?? (cardAdded ? "카드를 추가했어요." : null)}
            </div>
            {placementDialog}
          </>
        )}
      </div>
    </main>
  );
}
