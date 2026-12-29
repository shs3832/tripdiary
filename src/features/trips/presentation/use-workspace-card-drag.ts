import { type DragEvent, useState } from "react";
import type { TripCard } from "@/types/trip";

type OrderTarget = { cardId: string; edge: "before" | "after" };
type DropTarget = { kind: "move"; date: string | null } | ({ kind: "reorder"; date: string } & OrderTarget);
type Drag = { card: TripCard; version: string; target?: DropTarget };

const cardType = "application/x-trip-diary-card";

function orderTarget(event: DragEvent<HTMLElement>, cards: TripCard[], draggedId: string): OrderTarget | null {
  const list = event.currentTarget.querySelector("[data-scheduled-cards]");
  if (!(event.target instanceof Node) || !list?.contains(event.target)) return null;
  let lastCard: TripCard | undefined;
  for (const [index, card] of cards.entries()) {
    if (card.id === draggedId) continue;
    const row = list.children.item(index);
    if (!row) continue;
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) return { cardId: card.id, edge: "before" };
    lastCard = card;
  }
  return lastCard ? { cardId: lastCard.id, edge: "after" } : null;
}

function sameTarget(previous: DropTarget | undefined, next: DropTarget) {
  if (!previous || previous.date !== next.date || previous.kind !== next.kind) return false;
  return previous.kind === "move" || (next.kind === "reorder" &&
    previous.cardId === next.cardId && previous.edge === next.edge);
}

export function useWorkspaceCardDrag({ version, enabled, desktop, onMove, onReorder }: {
  version: string;
  enabled: boolean;
  desktop: boolean;
  onMove: (card: TripCard, date: string | null) => void;
  onReorder: (card: TripCard, beforeCardId: string | null) => void;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const active = enabled && drag?.version === version ? drag : null;
  const target = active?.target;

  function start(event: DragEvent<HTMLElement>, card: TripCard) {
    if (!enabled || (!desktop && card.scheduledDate === null)) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(cardType, card.id);
    setDrag({ card, version });
  }

  function end() {
    setDrag(null);
  }

  function targetAt(event: DragEvent<HTMLElement>, card: TripCard, date: string | null, cards: TripCard[]): DropTarget | null {
    if (card.scheduledDate !== date) return desktop ? { kind: "move", date } : null;
    if (date === null) return null;
    const order = orderTarget(event, cards, card.id);
    return order && { kind: "reorder", date, ...order };
  }

  function clearTarget(date: string | null) {
    setDrag((previous) => previous?.target?.date === date ? { ...previous, target: undefined } : previous);
  }

  function dropArea(date: string | null, cards: TripCard[] = []) {
    return {
      onDragOver(event: DragEvent<HTMLElement>) {
        if (!active) return;
        const next = targetAt(event, active.card, date, cards);
        if (!next) {
          if (target?.date === date) clearTarget(date);
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (!sameTarget(target, next)) setDrag({ ...active, target: next });
      },
      onDragLeave(event: DragEvent<HTMLElement>) {
        if (!target || target.date !== date) return;
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        clearTarget(date);
      },
      onDrop(event: DragEvent<HTMLElement>) {
        if (!active || event.dataTransfer.getData(cardType) !== active.card.id) return;
        const next = targetAt(event, active.card, date, cards);
        if (!next) return;
        event.preventDefault();
        end();
        if (next.kind === "move") onMove(active.card, next.date);
        else onReorder(active.card, next.edge === "before" ? next.cardId : null);
      },
    };
  }

  return { enabled, activeCard: active?.card, target, start, end, dropArea };
}

export type WorkspaceCardDrag = ReturnType<typeof useWorkspaceCardDrag>;
