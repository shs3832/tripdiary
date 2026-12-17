"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { CardEditInput, TripSummary, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { saveCard, workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { CardEditorStatus, CardEditorView } from "../presentation/card-editor-view";
import type { CardEditBase, CardEditNotice, CardEditVerification } from "../workspace-types";
import { LogoutButton } from "./logout-button";
import { useEditorNavigation } from "./use-editor-navigation";
import { useWorkspaceUi } from "./workspace-provider";

function findNote(workspace: Workspace, cardId: string): CardEditBase | null {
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
    <CardEditorStatus
      notesHref={workspacePath(tripId)}
      status={query.isPending || query.isFetching ? "loading" : "error"}
      message={responseStatus === 404 ? "여행을 찾을 수 없어요." : "카드를 불러오지 못했어요."}
      onRetry={responseStatus !== 404 && responseStatus !== 401 ? () => void query.refetch() : undefined}
    />
  );
}

function LoadedEditor({ workspace, cardId }: { workspace: Workspace; cardId: string }) {
  const [initial] = useState(() => findNote(workspace, cardId));
  if (initial) return <CardEditForm initial={initial} trip={workspace.trip} />;
  return (
    <CardEditorStatus
      notesHref={workspacePath(workspace.trip.id)}
      status="missing-card"
      message="미배정 노트에서 카드를 찾을 수 없어요."
    />
  );
}

function CardEditForm({ initial, trip }: { initial: CardEditBase; trip: TripSummary }) {
  const client = useQueryClient();
  const options = workspaceQuery(trip.id);
  const [base, setBase] = useState(initial);
  const [title, setTitle] = useState(initial.card.title);
  const [content, setContent] = useState(initial.card.content ?? "");
  const [notice, setNotice] = useState<CardEditNotice | null>(null);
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

  async function verifySave(reason: CardEditVerification, attempted: CardEditInput) {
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

  async function submit() {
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

  function reviewLatest() {
    if (notice?.kind !== "review") return;
    setBase(notice.latest);
    setNotice(null);
  }

  function discardChanges() {
    leaveDialog.current?.close();
    leave();
  }

  return (
    <CardEditorView
      tripTitle={trip.title}
      title={title}
      content={content}
      notice={notice}
      busy={busy}
      canSave={!busy && dirty && Boolean(title.trim()) && !needsReview}
      saveLabel={checking ? "저장 상태 확인 중…" : mutation.isPending ? "저장하는 중…" : "변경사항 저장"}
      leaveDialog={leaveDialog}
      onRequestLeave={requestLeave}
      onDiscard={discardChanges}
      onSave={submit}
      onTitleChange={(nextTitle) => { clearInputNotice(); setTitle(nextTitle); }}
      onContentChange={(nextContent) => { clearInputNotice(); setContent(nextContent); }}
      onReview={reviewLatest}
      onVerify={retryVerification}
      logout={(
        <LogoutButton
          disabled={busy}
          confirmSignOut={() => !dirty || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")}
          onSignedOut={() => {
            allowDocumentExit();
            clearQuickTitle("");
            client.clear();
          }}
        />
      )}
    />
  );
}
