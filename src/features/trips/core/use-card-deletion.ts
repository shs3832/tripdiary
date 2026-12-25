import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useState } from "react";
import { signInMessage } from "../data/auth-api";
import { deleteCard, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import type { CardDeleteState, CardDeleteVerification, CardEditBase } from "../workspace-types";

export function useCardDeletion(
  tripId: string,
  base: CardEditBase,
  inFlightRef: RefObject<boolean>,
  onDeleted: (verifiedByRead: boolean) => void,
) {
  const client = useQueryClient();
  const [state, setState] = useState<CardDeleteState | null>(null);
  const cardId = base.card.id;
  const pending = state?.kind === "deleting" || state?.kind === "checking";
  const blocksWrites = pending || state?.kind === "verify" || state?.kind === "review" || state?.kind === "unavailable";

  async function verify(reason: CardDeleteVerification) {
    setState({ kind: "checking" });
    try {
      const workspace = await reloadWorkspace(client, tripId);
      const card = workspace.cards.find((item) => item.id === cardId);
      if (!card) {
        if (reason === "unknown") onDeleted(true);
        else setState({ kind: "unavailable", message: "카드가 이미 삭제됐어요. 작성한 내용은 이 화면에 남아 있어요." });
      } else if (reason === "rejected" || workspace.version !== base.version) {
        setState({ kind: "review", latest: { card, version: workspace.version } });
      } else {
        setState({ kind: "error", message: "카드가 아직 목록에 있어요. 삭제하려면 다시 확인해 주세요." });
      }
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 404) {
        setState({ kind: "unavailable", message: "여행을 찾을 수 없어요. 작성한 내용은 이 화면에 남아 있어요." });
        return;
      }
      setState({
        kind: "verify", reason, signIn: status === 401,
        message: status === 401 ? signInMessage : "삭제 결과를 확인하지 못했어요. 작성한 내용은 유지했어요.",
      });
    }
  }

  async function confirm() {
    if (inFlightRef.current || blocksWrites) return;
    inFlightRef.current = true;
    setState({ kind: "deleting" });
    const { queryKey } = workspaceQuery(tripId);
    try {
      await client.cancelQueries({ queryKey, exact: true });
      const workspace = await deleteCard(tripId, cardId, base.version);
      client.setQueryData(queryKey, workspace);
      onDeleted(false);
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 401 || status === 400 || status === 403) {
        setState({
          kind: "error", signIn: status === 401,
          message: status === 401 ? signInMessage : "카드를 삭제하지 못했어요. 작성한 내용은 유지했어요.",
        });
      } else {
        await verify(status === 404 || status === 409 ? "rejected" : "unknown");
      }
    } finally {
      inFlightRef.current = false;
    }
  }

  async function retryVerification() {
    if (inFlightRef.current || state?.kind !== "verify") return;
    inFlightRef.current = true;
    try {
      await verify(state.reason);
    } finally {
      inFlightRef.current = false;
    }
  }

  return { state, pending, blocksWrites, confirm, retryVerification, clear: () => setState(null) };
}
