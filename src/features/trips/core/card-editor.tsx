"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { CardEditInput, TripSummary, Workspace } from "@/types/trip";
import { cardLinkHostname, draftCardLink, reviewLinkDrafts, savedLinksMatch } from "../card-links";
import { signInMessage } from "@/features/auth/data/auth-api";
import { saveCard, workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { CardEditorStatus, CardEditorView } from "../presentation/card-editor-view";
import paperLayout from "../presentation/paper-trip-layout.module.css";
import { tripDayNumber, tripDays } from "../trip-days";
import type { CardEditBase, CardEditNotice, CardEditVerification } from "../workspace-types";
import { LogoutButton } from "./logout-button";
import { useLeaveTripSession } from "./trip-session";
import { useCardDeletion } from "./use-card-deletion";
import { useEditorNavigation } from "./use-editor-navigation";
import { useWorkspaceUi } from "./workspace-provider";

function findCard(workspace: Workspace, cardId: string): CardEditBase | null {
  const card = workspace.cards.find((item) => item.id === cardId);
  return card ? { card, version: workspace.version } : null;
}

export function CardEditor({ tripId, cardId }: { tripId: string; cardId: string }) {
  const leave = useLeaveTripSession();
  const query = useQuery(workspaceQuery(tripId));
  const origin = useWorkspaceUi((state) => state.editorOrigin);
  const fromWorkspace = origin?.cardId === cardId;
  const backLabel = fromWorkspace && origin.scheduledDate ? "일정" : "여행 노트";
  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  const tripNotFound = responseStatus === 404;
  useEffect(() => {
    if (!query.data && responseStatus === 401) leave();
  }, [leave, query.data, responseStatus]);

  if (query.data) return <LoadedEditor workspace={query.data} cardId={cardId} backLabel={backLabel}
    fromWorkspace={fromWorkspace} sessionExpired={responseStatus === 401} />;

  return (
    <CardEditorStatus
      workspaceHref={workspacePath(tripId)}
      backLabel={backLabel}
      status={query.isPending || query.isFetching ? "loading" : tripNotFound ? "not-found" : "error"}
      message={tripNotFound ? "여행을 찾을 수 없습니다." : "노트를 불러오지 못했습니다."}
      onRetry={!tripNotFound && responseStatus !== 401 ? () => void query.refetch() : undefined}
    />
  );
}

function LoadedEditor({ workspace, cardId, backLabel, fromWorkspace, sessionExpired }: {
  workspace: Workspace; cardId: string; backLabel: string; fromWorkspace: boolean; sessionExpired: boolean;
}) {
  const [initial] = useState(() => findCard(workspace, cardId));
  if (initial) return <CardEditForm initial={initial} trip={workspace.trip} backLabel={backLabel}
    fromWorkspace={fromWorkspace} sessionExpired={sessionExpired} />;
  return (
    <CardEditorStatus
      workspaceHref={workspacePath(workspace.trip.id)}
      backLabel={backLabel}
      status="not-found"
      message="이 여행에서 노트를 찾을 수 없습니다."
    />
  );
}

function CardEditForm({ initial, trip, backLabel, fromWorkspace, sessionExpired }: {
  initial: CardEditBase; trip: TripSummary; backLabel: string; fromWorkspace: boolean; sessionExpired: boolean;
}) {
  const client = useQueryClient();
  const options = workspaceQuery(trip.id);
  const [base, setBase] = useState(initial);
  const [title, setTitle] = useState(initial.card.title);
  const [content, setContent] = useState(initial.card.content ?? "");
  const [links, setLinks] = useState(() => initial.card.links.map(draftCardLink));
  const nextLinkKey = useRef(0);
  const [notice, setNotice] = useState<CardEditNotice | null>(null);
  const [checking, setChecking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const inFlight = useRef(false);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const draftAtSave = useRef<CardEditInput | null>(null);
  const quickTitle = useWorkspaceUi((state) => state.quickTitle);
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const setCardDeletionResult = useWorkspaceUi((state) => state.setCardDeletionResult);
  const mutation = useMutation({
    mutationFn: ({ input, version }: { input: CardEditInput; version: string }) =>
      saveCard(trip.id, initial.card.id, version, input),
    networkMode: "always",
    onMutate: () => client.cancelQueries({ queryKey: options.queryKey, exact: true }),
    onSuccess: (workspace) => client.setQueryData(options.queryKey, workspace),
  });
  const dirty = title !== base.card.title || content !== (base.card.content ?? "") ||
    !savedLinksMatch(base.card.links, links.map(({ id, url, label }) => ({ id, url, label: label || null })));
  const deletion = useCardDeletion(trip.id, base, inFlight, finishDeletion);
  const busy = mutation.isPending || checking || deletion.pending || signingOut;
  const needsSignIn = sessionExpired || notice?.kind === "login" || (notice?.kind === "verify" && notice.signIn) ||
    (deletion.state && "signIn" in deletion.state && deletion.state.signIn);
  const editingLocked = busy || notice?.kind === "verify" || deletion.state?.kind === "verify";
  const needsReview = notice?.kind === "review" || notice?.kind === "verify" || notice?.kind === "unavailable";
  const latest = notice?.kind === "review" ? notice.latest : deletion.state?.kind === "review" ? deletion.state.latest : null;
  const reviewedLinks = latest ? reviewLinkDrafts(links, base.card.links, latest.card.links) : null;
  const reviewRecreatesLink = reviewedLinks?.some((link) =>
    !link.id && links.some((draft) => draft.id && draft.key === link.key));
  const { allowDocumentExit, leave, protectHistory, requestLeave } = useEditorNavigation(
    workspacePath(trip.id), fromWorkspace, dirty, busy, leaveDialog, deleteDialog,
  );
  const canDelete = !busy && !needsReview && !deletion.blocksWrites;
  const period = tripDays(trip);
  const scheduledDate = base.card.scheduledDate;
  const scheduledDay = period && scheduledDate ? tripDayNumber(period, scheduledDate) : null;

  function finishDeletion(verifiedByRead: boolean) {
    setCardDeletionResult({ tripId: trip.id, verifiedByRead });
    leave();
  }

  function confirmDeletion() {
    if (!canDelete || inFlight.current || !deleteDialog.current?.open) return;
    protectHistory();
    deleteDialog.current.close();
    setNotice(null);
    void deletion.confirm();
  }

  async function verifySave(reason: CardEditVerification, attempted: CardEditInput) {
    setChecking(true);
    try {
      const workspace = await reloadWorkspace(client, trip.id);
      const latest = findCard(workspace, initial.card.id);
      if (!latest) {
        setNotice({ kind: "unavailable", message: "이 여행에서 노트를 찾을 수 없습니다. 작성한 내용은 이 화면에 남아 있습니다." });
      } else if (reason === "unknown" && latest.card.title === attempted.title &&
        latest.card.content === attempted.content && savedLinksMatch(latest.card.links, attempted.links, true)) {
        leave();
      } else if (reason === "conflict" || latest.version !== base.version) {
        setNotice({ kind: "review", latest });
      } else {
        setNotice({ kind: "error", message: "저장되지 않았습니다. 다시 저장해 주세요." });
      }
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify", reason, signIn,
        message: signIn ? signInMessage : "저장 여부를 확인하지 못했습니다. 작성한 내용은 이 화면에 남아 있습니다.",
      });
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    const trimmedTitle = title.trim();
    if (inFlight.current || !dirty || !trimmedTitle || needsReview || deletion.blocksWrites) return;
    const invalidLink = links.findIndex((link) => !cardLinkHostname(link.url));
    if (invalidLink >= 0) {
      setNotice({ kind: "input", field: { linkIndex: invalidLink }, message: "유효한 HTTP 또는 HTTPS 주소를 입력해 주세요." });
      return;
    }
    const input: CardEditInput = {
      title: trimmedTitle,
      content: content.trim() ? content : null,
      links: links.map(({ id, url, label }) => ({ id, url: url.trim(), label: label.trim() || null })),
    };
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
        setNotice({ kind: "unavailable", message: "노트를 저장할 수 없습니다. 작성한 내용은 이 화면에 남아 있습니다." });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        const cardField = typeof error.fields?.title === "string" ? "title" :
          typeof error.fields?.content === "string" ? "content" : undefined;
        const linkError = Object.entries(error.fields ?? {}).find(([key, value]) =>
          /^links\.\d+\./.test(key) && typeof value === "string");
        const field = cardField ?? (linkError ? { linkIndex: Number(linkError[0].split(".")[1]) } : undefined);
        const linksError = typeof error.fields?.links === "string" ? error.fields.links : undefined;
        const message = cardField ? String(error.fields?.[cardField]) :
          String(linkError?.[1] ?? linksError ?? "저장하지 못했습니다. 입력한 내용을 확인해 주세요.");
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
    if (!latest || !reviewedLinks) return;
    if (title === base.card.title) setTitle(latest.card.title);
    if (content === (base.card.content ?? "")) setContent(latest.card.content ?? "");
    setLinks(reviewedLinks);
    setBase(latest);
    setNotice(null);
    deletion.clear();
  }

  function addLink() {
    clearInputNotice();
    const key = `new-link-${nextLinkKey.current++}`;
    setLinks((current) => [...current, { key, url: "", label: "" }]);
  }

  function changeLink(key: string, field: "url" | "label", value: string) {
    clearInputNotice();
    setLinks((current) => current.map((link) => link.key === key ? { ...link, [field]: value } : link));
  }

  function removeLink(key: string) {
    clearInputNotice();
    setLinks((current) => current.filter((link) => link.key !== key));
  }

  function discardChanges() {
    leaveDialog.current?.close();
    leave();
  }

  return (
    <CardEditorView
      tripTitle={trip.title}
      scheduledDate={scheduledDate}
      scheduledDay={scheduledDay}
      backLabel={backLabel}
      title={title}
      content={content}
      links={links}
      savedLinks={base.card.links}
      notice={notice}
      reviewRecreatesLink={reviewRecreatesLink}
      busy={busy}
      editingLocked={editingLocked}
      canSave={!busy && dirty && Boolean(title.trim()) && !needsReview && !deletion.blocksWrites}
      savePending={mutation.isPending || checking}
      saveLabel={checking ? "저장 여부 확인 중" : mutation.isPending ? "저장 중" : "변경사항 저장"}
      leaveDialog={leaveDialog}
      onRequestLeave={requestLeave}
      onDiscard={discardChanges}
      onSave={submit}
      onTitleChange={(nextTitle) => { clearInputNotice(); setTitle(nextTitle); }}
      onContentChange={(nextContent) => { clearInputNotice(); setContent(nextContent); }}
      onAddLink={addLink}
      onLinkChange={changeLink}
      onRemoveLink={removeLink}
      onReview={reviewLatest}
      onVerify={retryVerification}
      deleteDialog={deleteDialog}
      deletion={{
        state: deletion.state,
        cardTitle: base.card.title,
        dirty,
        canDelete,
        onConfirm: confirmDeletion,
        onVerify: deletion.retryVerification,
      }}
      logout={!needsSignIn && (
        <LogoutButton
          buttonClassName={paperLayout.logoutButton}
          disabled={busy}
          hasDraft={dirty || Boolean(quickTitle.trim())}
          onPendingChange={(pending) => {
            inFlight.current = pending;
            setSigningOut(pending);
          }}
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
