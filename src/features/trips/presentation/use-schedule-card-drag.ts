import { type DragEvent, useState } from "react";
import type { TripCard } from "@/types/trip";

type DropTarget = { cardId: string; edge: "before" | "after" };
type Drag = { card: TripCard; version: string; target?: DropTarget };

function dropTarget(event: DragEvent<HTMLUListElement>, cards: TripCard[], draggedId: string): DropTarget | null {
  let lastCard: TripCard | undefined;
  for (const [index, card] of cards.entries()) {
    if (card.id === draggedId) continue;
    const row = event.currentTarget.children.item(index);
    if (!row) continue;
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) return { cardId: card.id, edge: "before" };
    lastCard = card;
  }
  return lastCard ? { cardId: lastCard.id, edge: "after" } : null;
}

export function useScheduleCardDrag(
  version: string,
  enabled: boolean,
  onReorder: (card: TripCard, beforeCardId: string | null) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const activeDrag = enabled && drag?.version === version ? drag : null;

  function start(event: DragEvent<HTMLElement>, card: TripCard) {
    if (!enabled) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.id);
    setDrag({ card, version });
  }

  function end() {
    setDrag(null);
  }

  function leave(event: DragEvent<HTMLUListElement>) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    setDrag((previous) => previous?.target ? { card: previous.card, version: previous.version } : previous);
  }

  function over(event: DragEvent<HTMLUListElement>, dayCards: TripCard[]) {
    if (!activeDrag || activeDrag.card.scheduledDate !== dayCards[0]?.scheduledDate) return;
    const target = dropTarget(event, dayCards, activeDrag.card.id);
    if (!target) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDrag((previous) => {
      if (!previous || (previous.target?.cardId === target.cardId && previous.target.edge === target.edge)) return previous;
      return { ...previous, target };
    });
  }

  function drop(event: DragEvent<HTMLUListElement>, dayCards: TripCard[]) {
    if (!activeDrag || activeDrag.card.scheduledDate !== dayCards[0]?.scheduledDate) return;
    event.preventDefault();
    end();
    const target = dropTarget(event, dayCards, activeDrag.card.id);
    if (target) onReorder(activeDrag.card, target.edge === "before" ? target.cardId : null);
  }

  return { activeDrag, start, end, leave, over, drop };
}
