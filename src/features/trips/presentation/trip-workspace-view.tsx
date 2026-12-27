import Image from "next/image";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import paperButton from "@/components/paper-button.module.css";
import { PaperPageState } from "@/components/paper-page-state";
import type { TripCard, TripSummary } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import type { WorkspaceTab } from "../workspace-types";
import { CardActions } from "./card-actions";
import paperLayout from "./trip-create.module.css";
import scheduleStyles from "./trip-schedule.module.css";
import noteStyles from "./trip-workspace.module.css";
import listStyles from "./trips-list.module.css";
import type { WorkspaceCardDrag } from "./use-workspace-card-drag";

type TripWorkspaceViewProps = {
  hidden: boolean;
  desktop: boolean;
  signingOut: boolean;
  trip: TripSummary | null;
  tripHref: string;
  notes: TripCard[];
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
  workspaceToast: string | null;
  cardAdded: boolean;
  quickCardForm: ReactNode;
  logout: ReactNode;
  schedule: ReactNode;
  placementDialog: ReactNode;
};

export function TripWorkspaceView({
  hidden, desktop, signingOut, trip, tripHref, notes, load, tabs, notesTabRef, scheduleTabRef, notesHeadingRef, scheduleHeadingRef,
  drag, actions, placementNotice, workspaceToast, cardAdded,
  quickCardForm, logout, schedule, placementDialog,
}: TripWorkspaceViewProps) {
  const { onDelete } = actions;
  const hasPeriod = Boolean(trip?.startDate && trip.endDate);
  const dropZones = desktop && hasPeriod;
  const settings = trip && (
    <button type="button" className={`${paperButton.secondary} ${noteStyles.settings}`} aria-label="여행 설정"
      disabled={!actions.canPlace || signingOut} onClick={(event) => actions.onSettings(event.currentTarget)}>
      <span className={`${paperButton.icon} ${noteStyles.settingsIcon}`} aria-hidden="true" />
      <span className={noteStyles.settingsLabel}>여행 설정</span>
    </button>
  );

  return (
    <main className={noteStyles.workspace} hidden={hidden}>
      <header className={noteStyles.toolbar}>
        <div className={`${paperLayout.header} ${noteStyles.frame}`}>
          <div className={noteStyles.toolbarStart}>
            {desktop && <p className={listStyles.brand} aria-hidden="true">Trip Diary</p>}
            <Link href="/trips" className={paperLayout.back} inert={signingOut}>
              <span className={paperLayout.backIcon} aria-hidden="true" /> 내 여행
            </Link>
          </div>
          <div className={noteStyles.headerActions}>
            {!desktop && settings}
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
              <p>
                {trip.destination && <>{trip.destination} · </>}
                {formatTripPeriod(trip.startDate, trip.endDate)}
              </p>
            )}
          </div>
          {desktop && settings}
        </div>
      </div>
      <div className={`${noteStyles.frame} ${noteStyles.workspaceContent}`}>
        {load.loading && <PaperPageState loading message="여행을 불러오는 중…" />}
        {load.missing && (
          <PaperPageState message="여행을 찾을 수 없어요.">
            <Link href="/trips" className={paperButton.primary}>내 여행으로</Link>
          </PaperPageState>
        )}
        {load.signIn && (
          <PaperPageState message={load.signIn}>
            <Link className={paperButton.primary} href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
            <button type="button" className={paperButton.secondary} onClick={load.retry}>다시 시도</button>
          </PaperPageState>
        )}
        {load.error && (
          <PaperPageState message="여행을 불러오지 못했어요.">
            <button type="button" className={paperButton.primary} disabled={signingOut} onClick={load.retry}>
              <span className={`${paperButton.icon} ${paperButton.retryIcon}`} aria-hidden="true" /> 다시 시도
            </button>
          </PaperPageState>
        )}
        {trip && (
          <>
            {!desktop && <div role="tablist" aria-label="여행 작업공간" className={scheduleStyles.tabs} inert={signingOut}>
              <button type="button" role="tab" id="notes-tab" ref={notesTabRef} aria-controls="notes-panel"
                aria-selected={tabs.selected === "notes"} tabIndex={tabs.selected === "notes" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("notes")}>
                <span className={`${scheduleStyles.tabIcon} ${scheduleStyles.notesTabIcon}`} aria-hidden="true" />
                여행 노트
              </button>
              <button type="button" role="tab" id="schedule-tab" ref={scheduleTabRef} aria-controls="schedule-panel"
                aria-selected={tabs.selected === "schedule"} tabIndex={tabs.selected === "schedule" ? 0 : -1}
                onKeyDown={tabs.onKeyDown} onClick={() => tabs.onChange("schedule")}>
                <span className={`${scheduleStyles.tabIcon} ${scheduleStyles.scheduleTabIcon}`} aria-hidden="true" />
                일정
              </button>
            </div>}
            <div className={desktop ? noteStyles.columns : undefined} inert={signingOut}>
              <section className={noteStyles.notes} id="notes-panel" role={desktop ? undefined : "tabpanel"}
                aria-labelledby={desktop ? "trip-notes-title" : "notes-tab"} hidden={!desktop && tabs.selected !== "notes"}>
                <h2 id="trip-notes-title" className={desktop ? noteStyles.panelHeading : noteStyles.heading}
                  ref={notesHeadingRef} tabIndex={desktop ? -1 : undefined}>여행 노트</h2>
                {quickCardForm}
                <div className={noteStyles.listHeading}>
                  <h3>미배정 노트</h3>
                  <span>{notes.length}개</span>
                </div>
                {placementNotice && (
                  <p className={scheduleStyles.periodNotice} role="alert">{placementNotice}</p>
                )}
                {notes.length ? (
                  <ul className={noteStyles.list} role="list">
                    {notes.map((note) => {
                      const content = (
                        <>
                          <span className={noteStyles.noteTitle}>{note.title}</span>
                          {note.content && <span className={noteStyles.noteDescription}>{note.content}</span>}
                          {note.links.length > 0 && (
                            <span className={noteStyles.noteLinks}>
                              <span className={`${paperButton.icon} ${noteStyles.noteLinkIcon}`} aria-hidden="true" />
                              참고 링크 {note.links.length}개
                            </span>
                          )}
                        </>
                      );
                      return <li className={`${noteStyles.card} ${scheduleStyles.note}`} key={note.id}>
                        {dropZones && (
                          <span className={scheduleStyles.dragHandle} draggable={drag.enabled} aria-hidden="true"
                            title="끌어서 일정에 배치" onDragStart={(event) => drag.start(event, note)} onDragEnd={drag.end} />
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
                              { label: "일정에 배치", iconClassName: scheduleStyles.placementIcon,
                                onSelect: (trigger) => actions.onPlace(note, trigger) },
                            ]} />
                        )}
                      </li>;
                    })}
                  </ul>
                ) : (
                  <div className={noteStyles.empty}>
                    <span className={noteStyles.emptyIcon} aria-hidden="true" />
                    <strong>아직 미배정 노트가 없어요</strong>
                    <p>위 입력창에서 첫 카드를 추가해 보세요.</p>
                  </div>
                )}
                {dropZones && (
                  <>
                    <div className={noteStyles.returnDrop} data-drop-active={drag.target?.kind === "move" && drag.target.date === null || undefined}
                      {...drag.dropArea(null)}>여기에 놓아 여행 노트로 돌려보내기</div>
                    <p className={noteStyles.dragHint}>카드를 날짜로 드래그하거나 카드 메뉴에서 배치할 수 있어요.</p>
                  </>
                )}
              </section>
              <section id="schedule-panel" role={desktop ? undefined : "tabpanel"}
                aria-labelledby={desktop ? "trip-schedule-title" : "schedule-tab"} hidden={!desktop && tabs.selected !== "schedule"}>
                {desktop && (
                  <div className={noteStyles.panelHeader}>
                    <h2 id="trip-schedule-title" className={noteStyles.panelHeading} ref={scheduleHeadingRef} tabIndex={-1}>날짜별 일정</h2>
                    {hasPeriod && (
                      <div className={noteStyles.scheduleTools}>
                        <p className={noteStyles.dragHint}>핸들을 잡고 날짜나 순서를 변경하세요.</p>
                        <button type="button" className={`${paperButton.secondary} ${scheduleStyles.periodControl}`} disabled={!actions.canPlace}
                          onClick={(event) => actions.onOpenPeriod(event.currentTarget)}>
                          <span className={`${paperButton.icon} ${scheduleStyles.periodIcon}`} aria-hidden="true" />
                          여행 기간 변경
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {schedule}
              </section>
            </div>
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
