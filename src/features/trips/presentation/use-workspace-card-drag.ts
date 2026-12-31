import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { TripCard } from "@/types/trip";

type DropTarget =
  | { kind: "move"; date: string | null }
  | { kind: "reorder"; beforeCardId: string | null };

type Drag = { card: TripCard; target: DropTarget | null };

function targetAt(x: number, y: number, card: TripCard, desktop: boolean): DropTarget | null {
  const hit = document.elementFromPoint(x, y);
  const zone = hit?.closest<HTMLElement>("[data-drop-date]");
  if (!zone) return null;
  const date = zone.dataset.dropDate || null;
  if (date !== card.scheduledDate) return desktop ? { kind: "move", date } : null;

  const list = hit?.closest("[data-scheduled-cards]");
  if (!date || !list) return null;
  // DOM order stays unchanged while CSS moves the gap. Ignore the lifted row.
  for (const row of list.querySelectorAll<HTMLElement>("[data-card-id]")) {
    const id = row.dataset.cardId;
    if (!id || id === card.id) continue;
    const bounds = row.getBoundingClientRect();
    if (y < bounds.top + bounds.height / 2) {
      return { kind: "reorder", beforeCardId: id };
    }
  }
  return { kind: "reorder", beforeCardId: null };
}

function sameTarget(a: DropTarget | null, b: DropTarget | null) {
  if (!a || !b) return a === b;
  return a.kind === "move" ? b.kind === "move" && a.date === b.date
    : b.kind === "reorder" && a.beforeCardId === b.beforeCardId;
}

export function useWorkspaceCardDrag({ version, page, enabled, desktop, onMove, onReorder }: {
  version: string;
  page: number;
  enabled: boolean;
  desktop: boolean;
  onMove: (card: TripCard, date: string | null) => void;
  onReorder: (card: TripCard, beforeCardId: string | null) => void;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  // Changing pages can remove the handle before it receives lostpointercapture.
  useEffect(() => () => cancel.current?.(), [version, page, enabled, desktop]);

  function start(event: PointerEvent<HTMLElement>, card: TripCard) {
    if (!enabled || !event.isPrimary || event.button !== 0 || cancel.current) return;
    const handle: HTMLElement = event.currentTarget;
    const row = handle.closest("li");
    if (!row) return;
    const { pointerId, clientX: startX, clientY: startY } = event;
    const bounds = row.getBoundingClientRect();
    const style = row.style;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let x = startX, y = startY;
    let lifted = false;
    let target: DropTarget | null = null;
    let frame = 0;

    function end() {
      controller.abort();
      cancelAnimationFrame(frame);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      if (lifted) {
        for (const key of ["width", "height", "x", "y"]) style.removeProperty("--lift-" + key);
      }
      cancel.current = null;
      setDrag(null);
    }

    function updateTarget() {
      const next = targetAt(x, y, card, desktop);
      if (!sameTarget(target, next)) {
        target = next;
        setDrag({ card, target });
      }
    }

    function scroll() {
      frame = 0;
      const speed = y < 96 ? -10 : y > window.innerHeight - 48 ? 10 : 0;
      if (!speed || y < 0 || y >= window.innerHeight) return;
      const previous = window.scrollY;
      window.scrollBy(0, speed);
      if (window.scrollY !== previous) {
        frame = requestAnimationFrame(scroll);
      }
    }

    handle.setPointerCapture(pointerId);
    cancel.current = end;
    handle.addEventListener("pointermove", (move) => {
      if (move.pointerId !== pointerId) return;
      x = move.clientX;
      y = move.clientY;
      if (!lifted) {
        if (Math.hypot(x - startX, y - startY) < 5) return;
        lifted = true;
        style.setProperty("--lift-width", bounds.width + "px");
        style.setProperty("--lift-height", bounds.height + "px");
        setDrag({ card, target: null });
      }
      style.setProperty("--lift-x", bounds.left + x - startX + "px");
      style.setProperty("--lift-y", bounds.top + y - startY + "px");
      updateTarget();
      if (!frame) frame = requestAnimationFrame(scroll);
    }, options);
    handle.addEventListener("pointerup", (up) => {
      if (up.pointerId !== pointerId) return;
      const drop = lifted && targetAt(up.clientX, up.clientY, card, desktop);
      end();
      if (!drop) return;
      if (drop.kind === "move") onMove(card, drop.date);
      else onReorder(card, drop.beforeCardId);
    }, options);
    handle.addEventListener("lostpointercapture", end, options);
    handle.addEventListener("pointercancel", end, options);
    window.addEventListener("scroll", () => {
      if (lifted) updateTarget();
    }, options);
    window.addEventListener("blur", end, options);
    window.addEventListener("resize", end, options);
    window.addEventListener("keydown", (key) => {
      if (key.key === "Escape") end();
    }, options);
  }

  return { enabled, activeCard: drag?.card, target: drag?.target, start };
}

export type WorkspaceCardDrag = ReturnType<typeof useWorkspaceCardDrag>;
