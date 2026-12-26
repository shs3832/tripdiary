import { type KeyboardEvent, useEffect, useRef } from "react";
import type { WorkspaceTab } from "../workspace-types";

export function useWorkspaceFocus(
  desktop: boolean, tab: WorkspaceTab, setTab: (tab: WorkspaceTab) => void, flowOpen: boolean,
) {
  const notesTabRef = useRef<HTMLButtonElement>(null);
  const scheduleTabRef = useRef<HTMLButtonElement>(null);
  const notesHeadingRef = useRef<HTMLHeadingElement>(null);
  const scheduleHeadingRef = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const restore = useRef<"trigger" | "panel" | null>(null);
  const notes = desktop ? notesHeadingRef : notesTabRef;
  const schedule = desktop ? scheduleHeadingRef : scheduleTabRef;
  const activePanel = tab === "schedule" ? schedule : notes;

  useEffect(() => {
    if (flowOpen || !restore.current) return;
    const target = restore.current === "trigger" ? trigger.current : null;
    restore.current = null;
    trigger.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
    else activePanel.current?.focus({ preventScroll: true });
  }, [flowOpen, activePanel]);

  function switchView(event: KeyboardEvent<HTMLButtonElement>) {
    let next: WorkspaceTab;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = tab === "notes" ? "schedule" : "notes";
    else if (event.key === "Home") next = "notes";
    else if (event.key === "End") next = "schedule";
    else return;
    event.preventDefault();
    setTab(next);
    (next === "notes" ? notesTabRef : scheduleTabRef).current?.focus();
  }

  return {
    view: {
      notesTabRef, scheduleTabRef, notesHeadingRef, scheduleHeadingRef,
      tabs: { selected: tab, onChange: setTab, onKeyDown: switchView },
    },
    focusPanel: () => activePanel.current?.focus(),
    rememberTrigger: (element: HTMLElement) => { trigger.current = element; },
    restoreAfterClose: (target: "trigger" | "panel" | null) => {
      restore.current = target;
      if (!target) trigger.current = null;
    },
  };
}
