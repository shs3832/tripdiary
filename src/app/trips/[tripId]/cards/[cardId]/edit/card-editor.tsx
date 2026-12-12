"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { LogoutButton } from "../../../../logout-button";
import tripStyles from "../../../../page.module.css";
import creationStyles from "../../../../new/page.module.css";
import { useWorkspaceUi } from "../../../workspace-provider";
import {
  type CardEditInput, type TripCard, type Workspace, reloadWorkspace, saveCard, signInMessage,
  workspacePath, workspaceQuery, WorkspaceRequestError,
} from "../../../workspace-query";
import { useEditorNavigation } from "./use-editor-navigation";
import styles from "./card-editor.module.css";

type EditBase = { card: TripCard; version: string };
type Verification = "conflict" | "unknown";
type Notice =
  | { kind: "input" | "error" | "login" | "unavailable"; message: string; field?: "title" | "content" }
  | { kind: "verify"; reason: Verification; message: string; signIn: boolean }
  | { kind: "review"; latest: EditBase };

function findNote(workspace: Workspace, cardId: string): EditBase | null {
  const card = workspace.cards.find((item) => item.id === cardId && item.scheduledDate === null);
  return card ? { card, version: workspace.version } : null;
}

export function CardEditor({ tripId, cardId }: { tripId: string; cardId: string }) {
  const query = useQuery(workspaceQuery(tripId));
  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  useEffect(() => {
    if (!query.data && responseStatus === 401) window.location.replace("/login");
  }, [query.data, responseStatus]);

  if (query.data) return <LoadedEditor workspace={query.data} cardId={cardId} />;

  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <Link href={workspacePath(tripId)} className={creationStyles.back}>
          <span className={creationStyles.backIcon} aria-hidden="true" />여행 노트
        </Link>
        <h1>카드 편집</h1>
        {query.isPending || query.isFetching ? (
          <p role="status">카드를 불러오는 중…</p>
        ) : (
          <div className={tripStyles.message}>
            <p role="alert">{responseStatus === 404 ? "여행을 찾을 수 없어요." : "카드를 불러오지 못했어요."}</p>
            {responseStatus !== 404 && responseStatus !== 401 && (
              <button className={tripStyles.retry} type="button" onClick={() => void query.refetch()}>다시 시도</button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function LoadedEditor({ workspace, cardId }: { workspace: Workspace; cardId: string }) {
  const [initial] = useState(() => findNote(workspace, cardId));
  if (initial) return <CardEditForm initial={initial} trip={workspace.trip} />;
  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <Link href={workspacePath(workspace.trip.id)} className={creationStyles.back}>
          <span className={creationStyles.backIcon} aria-hidden="true" />여행 노트
        </Link>
        <h1>카드 편집</h1>
        <p role="alert">미배정 노트에서 카드를 찾을 수 없어요.</p>
      </div>
    </main>
  );
}

function CardEditForm({ initial, trip }: { initial: EditBase; trip: Workspace["trip"] }) {
  const client = useQueryClient();
  const options = workspaceQuery(trip.id);
  const [base, setBase] = useState(initial);
  const [title, setTitle] = useState(initial.card.title);
  const [content, setContent] = useState(initial.card.content ?? "");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const draftAtSave = useRef<CardEditInput | null>(null);
  const fromNotes = useWorkspaceUi((state) => state.editorFromNotes === initial.card.id);
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const mutation = useMutation({
    mutationFn: ({ input, version }: { input: CardEditInput; version: string }) =>
      saveCard(trip.id, initial.card.id, version, input),
    networkMode: "always",
    onMutate: () => client.cancelQueries({ queryKey: options.queryKey, exact: true }),
    onSuccess: (workspace) => client.setQueryData(options.queryKey, workspace),
  });
  const dirty = title !== base.card.title || content !== (base.card.content ?? "");
  const busy = mutation.isPending || checking;
  const needsReview = notice?.kind === "review" || notice?.kind === "verify" || notice?.kind === "unavailable";
  const { allowDocumentExit, leave, protectHistory, requestLeave } = useEditorNavigation(
    workspacePath(trip.id), fromNotes, dirty, busy, leaveDialog,
  );

  async function verifySave(reason: Verification, attempted: CardEditInput) {
    setChecking(true);
    try {
      const workspace = await reloadWorkspace(client, trip.id);
      const latest = findNote(workspace, initial.card.id);
      if (!latest) {
        setNotice({ kind: "unavailable", message: "이 카드를 미배정 노트에서 찾을 수 없어요. 작성한 내용은 이 화면에 남아 있어요." });
      } else if (reason === "unknown" && latest.card.title === attempted.title && latest.card.content === attempted.content) {
        leave();
      } else if (reason === "conflict" || latest.version !== base.version) {
        setNotice({ kind: "review", latest });
      } else {
        setNotice({ kind: "error", message: "저장된 변경사항을 확인하지 못했어요. 다시 저장해 주세요." });
      }
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify", reason, signIn,
        message: signIn ? signInMessage : "최신 저장 내용을 불러오지 못했어요. 작성한 내용은 유지했어요.",
      });
    } finally {
      setChecking(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (inFlight.current || !dirty || !trimmedTitle || needsReview) return;
    const input = { title: trimmedTitle, content: content.trim() ? content : null, links: base.card.links };
    draftAtSave.current = input;
    inFlight.current = true;
    setNotice(null);
    try {
      await mutation.mutateAsync({ input, version: base.version });
      leave();
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.code === "TRIP_VERSION_CONFLICT") {
        await verifySave("conflict", input);
      } else if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ kind: "login", message: signInMessage });
      } else if (error instanceof WorkspaceRequestError && error.status === 404) {
        setNotice({ kind: "unavailable", message: "카드를 저장할 수 없어요. 작성한 내용은 이 화면에 남아 있어요." });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        const field = typeof error.fields?.title === "string" ? "title" :
          typeof error.fields?.content === "string" ? "content" : undefined;
        const message = field ? String(error.fields?.[field]) : "변경사항을 저장하지 못했어요. 입력한 내용을 확인해 주세요.";
        setNotice({ kind: "input", message, field });
      } else {
        await verifySave("unknown", input);
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function retryVerification() {
    if (inFlight.current || notice?.kind !== "verify" || !draftAtSave.current) return;
    inFlight.current = true;
    try {
      await verifySave(notice.reason, draftAtSave.current);
    } finally {
      inFlight.current = false;
    }
  }

  function clearInputNotice() {
    protectHistory();
    if (notice?.kind === "input") setNotice(null);
  }

  return (
    <main className={`${tripStyles.page} ${creationStyles.page}`}>
      <div className={styles.content}>
        <header className={`${tripStyles.header} ${creationStyles.header}`}>
          <button type="button" className={creationStyles.back} disabled={busy} onClick={requestLeave}>
            <span className={creationStyles.backIcon} aria-hidden="true" />여행 노트
          </button>
          <LogoutButton
            disabled={busy}
            confirmSignOut={() => !dirty || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")}
            onSignedOut={() => {
              allowDocumentExit();
              clearQuickTitle("");
              client.clear();
            }}
          />
        </header>
        <h1>카드 편집</h1>
        <p className={styles.context}>{trip.title} · 미배정</p>

        <form className={styles.form} onSubmit={submit}>
          <div className={styles.field}>
            <label htmlFor="card-title">카드 제목 <span aria-hidden="true">*</span></label>
            <textarea
              id="card-title"
              className={styles.title}
              rows={1}
              value={title}
              readOnly={busy}
              required
              aria-describedby={notice?.kind === "input" && notice.field === "title" ? "title-hint edit-error" : "title-hint"}
              aria-invalid={notice?.kind === "input" && notice.field === "title" || undefined}
              onChange={(event) => { clearInputNotice(); setTitle(event.target.value); }}
            />
            <p className={styles.hint} id="title-hint">여행 노트와 일정에 표시되는 제목이에요.</p>
          </div>
          <div className={styles.field}>
            <label htmlFor="card-content">내용 (선택)</label>
            <textarea
              id="card-content"
              className={styles.description}
              value={content}
              readOnly={busy}
              aria-describedby={notice?.kind === "input" && notice.field === "content" ? "edit-error" : undefined}
              aria-invalid={notice?.kind === "input" && notice.field === "content" || undefined}
              onChange={(event) => { clearInputNotice(); setContent(event.target.value); }}
            />
          </div>
          {notice && notice.kind !== "review" && (
            <div className={styles.error}>
              <p id="edit-error" role="alert">{notice.message}</p>
              {(notice.kind === "login" || (notice.kind === "verify" && notice.signIn)) && (
                <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>
              )}
              {notice.kind === "verify" && (
                <button className={styles.secondary} disabled={busy} type="button" onClick={retryVerification}>
                  저장 상태 다시 확인
                </button>
              )}
            </div>
          )}
          {notice?.kind === "review" && (
            <section className={styles.review} aria-labelledby="latest-heading">
              <h2 id="latest-heading">최신 저장 내용</h2>
              <p role="alert">이 여행이 다른 곳에서 변경됐어요. 아래 내용과 작성 중인 입력을 확인해 주세요.</p>
              <dl>
                <dt>카드 제목</dt><dd>{notice.latest.card.title}</dd>
                <dt>내용</dt><dd>{notice.latest.card.content ?? "내용 없음"}</dd>
              </dl>
              <button className={styles.secondary} type="button" onClick={() => {
                setBase(notice.latest);
                setNotice(null);
              }}>최신 내용 확인했어요</button>
            </section>
          )}
          <button className={styles.save} disabled={busy || !dirty || !title.trim() || needsReview} type="submit">
            {checking ? "저장 상태 확인 중…" : mutation.isPending ? "저장하는 중…" : "변경사항 저장"}
          </button>
        </form>

        <dialog className={styles.dialog} ref={leaveDialog} aria-labelledby="leave-title">
          <h2 id="leave-title">변경사항을 저장하지 않고 나갈까요?</h2>
          <p>지금까지 입력한 내용은 사라져요.</p>
          <form method="dialog" className={styles.actions}>
            <button className={styles.save} type="submit">계속 편집</button>
            <button className={styles.secondary} type="button" onClick={() => {
              leaveDialog.current?.close();
              leave();
            }}>저장하지 않고 나가기</button>
          </form>
        </dialog>
      </div>
    </main>
  );
}
