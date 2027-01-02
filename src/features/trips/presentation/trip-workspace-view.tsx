import Image from "next/image";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { PaperButton, PaperButtonLink, PaperButtonIcon } from "@/components/paper-button";
import { PaperIllustration } from "@/components/paper-illustration";
import { PaperPageState } from "@/components/paper-page-state";
import { PaperWordmark } from "@/components/paper-wordmark";
import type { TripCard, TripSummary } from "@/types/trip";
import { formatTripSchedulePeriod } from "../trip-days";
import { formatTripPeriod } from "../trip-summary";
import type { WorkspaceTab } from "../workspace-types";
import { CardActions } from "./card-actions";
import { TripSignInLink } from "./trip-sign-in-link";
import { TripCardPreview } from "./trip-card-preview";
import paperLayout from "./paper-trip-layout.module.css";
import scheduleStyles from "./trip-schedule.module.css";
import noteStyles from "./trip-workspace.module.css";
import type { WorkspaceCardDrag } from "./use-workspace-card-drag";

type TripWorkspaceViewProps = {
  hidden: boolean;
  desktop: boolean;
  signingOut: boolean;
  trip: TripSummary | null;
  tripHref: string;
  notes: TripCard[];
  hasScheduledNotes: boolean;
  notesAwaitingRefresh: boolean;
  load: { missing: boolean; loading: boolean; error: boolean; signIn: string | null; retry: () => void };
  tabs: {
    selected: WorkspaceTab;
    onChange: (tab: WorkspaceTab) => void;
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  };
  notesTabRef: RefObject<HTMLButtonElement | null>;
  scheduleTabRef: RefObject<HTMLButtonElement | null>;
  notesHeadingRef: RefObject<HTMLHeadingElement | null>;
  scheduleHeadingRef: RefObject<HTMLHeadingElement | null>;
  drag: WorkspaceCardDrag;
  actions: {
    onSettings: (trigger: HTMLButtonElement) => void;
    onOpenPeriod: (trigger: HTMLButtonElement) => void;
    canOpenEditor: boolean;
    canPlace: boolean;
    onOpenEditor: (cardId: string) => void;
    onDelete?: (card: TripCard, trigger: HTMLElement) => void;
    onPlace: (card: TripCard, trigger: HTMLElement) => void;
  };
  placementNotice: string | null;
  workspaceFeedback: { message: string; visible: boolean } | null;
  cardAdded: boolean;
  quickCardForm: ReactNode;
  logout: ReactNode;
  schedule: ReactNode;
  placementDialog: ReactNode;
};

export function TripWorkspaceView({
  hidden, desktop, signingOut, trip, tripHref, notes, hasScheduledNotes, notesAwaitingRefresh, load, tabs,
  notesTabRef, scheduleTabRef, notesHeadingRef, scheduleHeadingRef,
  drag, actions, placementNotice, workspaceFeedback, cardAdded,
  quickCardForm, logout, schedule, placementDialog,
}: TripWorkspaceViewProps) {
  const { onDelete } = actions;
  const hasPeriod = Boolean(trip?.startDate && trip.endDate);
  const dropZones = desktop && hasPeriod;
  const settings = trip && (
    <PaperButton variant="secondary" className={noteStyles.settings} aria-label="여행 설정"
      disabled={!actions.canPlace || signingOut} onClick={(event) => actions.onSettings(event.currentTarget)}>
      <PaperButtonIcon className={noteStyles.settingsIcon} />
      <span className={noteStyles.settingsLabel}>여행 설정</span>
    </PaperButton>
  );

  return (
    <main className={noteStyles.workspace} hidden={hidden}>
      <header className={noteStyles.toolbar}>
        <div className={`${paperLayout.header} ${noteStyles.frame}`}>
          <div className={noteStyles.toolbarStart}>
            {desktop && <PaperWordmark decorative />}
            <Link href="/trips" className={paperLayout.back} inert={signingOut}>
              <span className={paperLayout.backIcon} aria-hidden="true" /> 내 여행
            </Link>
          </div>
          <div className={noteStyles.headerActions}>
            {!desktop && settings && (
              <details className={noteStyles.tripMenu} onKeyDown={(event) => {
                if (event.key !== "Escape" || !event.currentTarget.open) return;
                event.preventDefault();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }}>
                <summary aria-label="여행 메뉴">
                  <PaperButtonIcon className={noteStyles.tripMenuIcon} />
                </summary>
                <div className={noteStyles.tripMenuItems}>{settings}</div>
              </details>
            )}
            {logout}
          </div>
        </div>
      </header>
      <div className={paperLayout.banner} inert={signingOut}>
        <div className={`${noteStyles.frame} ${noteStyles.intro}`}>
          {desktop && trip && (
            <div className={noteStyles.cover}>
              <Image src="/paper/clay-diary.png" alt="" width={84} height={84} />
            </div>
          )}
          <div className={noteStyles.tripIdentity}>
            <h1>{trip?.title ?? "여행 노트"}</h1>
            {trip && (
              <div className={noteStyles.tripMeta}>
                <span>
                  {desktop && trip.destination && <>{trip.destination} · </>}
                  {desktop ? formatTripPeriod(trip.startDate, trip.endDate) : formatTripSchedulePeriod(trip.startDate, trip.endDate)}
                </span>
                {hasPeriod && (
                  <button type="button" className={noteStyles.periodControl} aria-label="여행 기간 변경"
                    disabled={!actions.canPlace} onClick={(event) => actions.onOpenPeriod(event.currentTarget)}>
                    기간 변경
                  </button>
                )}
              </div>
            )}
          </div>
          {desktop && settings}
        </div>
      </div>
      <div className={`${noteStyles.frame} ${noteStyles.workspaceContent}`}>
        {load.loading && <PaperPageState loading message="여행을 불러오는 중…" />}
        {load.missing && (
          <PaperPageState message="여행을 찾을 수 없습니다." illustration={<PaperIllustration name="not-found" />}>
            <PaperButtonLink href="/trips">내 여행으로</PaperButtonLink>
          </PaperPageState>
        )}
        {load.signIn && (
          <PaperPageState message={load.signIn}>
            <TripSignInLink variant="primary" />
            <PaperButton variant="secondary" onClick={load.retry}>다시 시도</PaperButton>
          </PaperPageState>
        )}
        {load.error && (
          <PaperPageState message="여행 정보를 불러오지 못했습니다.">
            <PaperButton disabled={signingOut} onClick={load.retry}>
              <PaperButtonIcon name="retry" /> 다시 시도
            </PaperButton>
          </PaperPageState>
        )}
        {trip && (
          <>
            {!desktop && <div role="tablist" aria-label="여행 작업공간" className={scheduleStyles.tabs} inert={signingOut}>
              <button type="button" role="tab" id="notes-tab" ref={notesTabRef} aria-controls="notes-panel"
                aria-selected={tabs.selected === "notes"} tabIndex={tabs.selected === "notes" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("notes")}>
                <span className={scheduleStyles.tabLabel}>여행 노트</span>
              </button>
              <button type="button" role="tab" id="schedule-tab" ref={scheduleTabRef} aria-controls="schedule-panel"
                aria-selected={tabs.selected === "schedule"} tabIndex={tabs.selected === "schedule" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("schedule")}>
                <span className={scheduleStyles.tabLabel}>일정</span>
              </button>
            </div>}
            <div className={desktop ? noteStyles.columns : undefined} inert={signingOut}>
              <section className={noteStyles.notes} id="notes-panel" role={desktop ? undefined : "tabpanel"}
                aria-labelledby={desktop ? "trip-notes-title" : "notes-tab"} hidden={!desktop && tabs.selected !== "notes"}>
                <h2 id="trip-notes-title" className={desktop ? noteStyles.panelHeading : noteStyles.heading}
                  ref={notesHeadingRef} tabIndex={desktop ? -1 : undefined}>
                  {desktop && <span className={`${scheduleStyles.tabIcon} ${scheduleStyles.notesTabIcon}`} aria-hidden="true" />}
                  여행 노트
                </h2>
                {quickCardForm}
                {notes.length > 0 && (
                  <div className={noteStyles.listHeading}>
                    <h3>날짜 미정</h3>
                    {desktop && <span>{notes.length}개</span>}
                  </div>
                )}
                {placementNotice && (
                  <p className={scheduleStyles.periodNotice} role="alert">{placementNotice}</p>
                )}
                {notes.length ? (
                  <ul className={noteStyles.list} role="list">
                    {notes.map((note) => {
                      const content = <TripCardPreview card={note} />;
                      return <li className={noteStyles.card} key={note.id}
                        data-dragging={drag.activeCard?.id === note.id || undefined}>
                        <div className={scheduleStyles.rowBody}>
                          {dropZones && (
                            <span className={scheduleStyles.dragHandle} data-enabled={drag.enabled} aria-hidden="true"
                              onPointerDown={(event) => drag.start(event, note)} />
                          )}
                          {actions.canOpenEditor ? (
                            <Link
                              className={noteStyles.cardLink}
                              href={`${tripHref}/cards/${encodeURIComponent(note.id)}/edit`}
                              aria-label={note.title}
                              onNavigate={() => actions.onOpenEditor(note.id)}
                            >
                              {content}
                            </Link>
                          ) : <div className={noteStyles.cardLink}>{content}</div>}
                          {actions.canPlace && (
                            <CardActions title={note.title}
                              onDelete={onDelete && ((trigger) => onDelete(note, trigger))}
                              actions={[
                                { label: "일정에 추가", iconClassName: scheduleStyles.placementIcon,
                                  onSelect: (trigger) => actions.onPlace(note, trigger) },
                              ]} />
                          )}
                        </div>
                      </li>;
                    })}
                  </ul>
                ) : !notesAwaitingRefresh && (
                  <div className={noteStyles.empty}>
                    {desktop ? <span className={noteStyles.emptyIcon} aria-hidden="true" /> : (
                      <Image className={noteStyles.emptyIllustration}
                        src="/paper/illustrations/no-notes.png" width={176} height={128} alt="" />
                    )}
                    <strong>{hasScheduledNotes ? "모든 노트를 일정에 추가했습니다." : "아직 작성한 노트가 없습니다."}</strong>
                  </div>
                )}
                {dropZones && drag.activeCard && drag.activeCard.scheduledDate !== null && (
                  <div className={noteStyles.returnDrop} data-drop-active={drag.target?.kind === "move" && drag.target.date === null || undefined}
                    data-drop-date="">여기로 끌어 노트로 이동</div>
                )}
              </section>
              <section id="schedule-panel" role={desktop ? undefined : "tabpanel"}
                aria-labelledby={desktop ? "trip-schedule-title" : "schedule-tab"} hidden={!desktop && tabs.selected !== "schedule"}>
                {desktop && (
                  <h2 id="trip-schedule-title" className={noteStyles.panelHeading} ref={scheduleHeadingRef} tabIndex={-1}>
                    <span className={`${scheduleStyles.tabIcon} ${scheduleStyles.scheduleTabIcon}`} aria-hidden="true" />
                    날짜별 일정
                  </h2>
                )}
                {schedule}
              </section>
            </div>
            <div role="status" className={workspaceFeedback?.visible
              ? `${noteStyles.toast} ${scheduleStyles.placementToast}`
              : "visually-hidden"}>
              {workspaceFeedback?.message ?? (cardAdded ? "노트를 추가했습니다." : null)}
            </div>
            {placementDialog}
          </>
        )}
      </div>
    </main>
  );
}
