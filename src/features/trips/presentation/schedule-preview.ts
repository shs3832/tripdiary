// Move the gap visually without moving the captured pointer's DOM node.
export function schedulePreview(cards: readonly { id: string }[], draggedId: string, beforeId: string | null) {
  const ids = cards.map((card) => card.id).filter((id) => id !== draggedId);
  const slot = beforeId === null ? ids.length : ids.indexOf(beforeId);
  if (slot < 0 || ids.length === cards.length) return null;
  ids.splice(slot, 0, draggedId);
  return new Map(ids.map((id, index) => [id, index]));
}
