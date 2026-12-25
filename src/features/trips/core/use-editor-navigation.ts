"use client";

import { useRouter } from "next/navigation";
import { type RefObject, useCallback, useEffect, useRef } from "react";

const historyMarker = "tripDiaryCardEditGuard";

export function useEditorNavigation(
  workspaceHref: string, fromWorkspace: boolean, dirty: boolean, busy: boolean, dialog: RefObject<HTMLDialogElement | null>,
  deleteDialog: RefObject<HTMLDialogElement | null>,
) {
  const router = useRouter();
  const guardActive = useRef(false);
  const leaving = useRef(false);

  const goToWorkspace = useCallback(() => {
    if (fromWorkspace) router.back();
    else router.replace(workspaceHref);
  }, [fromWorkspace, workspaceHref, router]);

  const protectHistory = useCallback(() => {
    if (!window.history.state?.[historyMarker]) {
      window.history.pushState({ ...window.history.state, [historyMarker]: true }, "", window.location.href);
    }
    guardActive.current = true;
  }, []);

  const leave = useCallback(() => {
    leaving.current = true;
    if (guardActive.current && window.history.state?.[historyMarker]) window.history.back();
    else goToWorkspace();
  }, [goToWorkspace]);

  const requestLeave = useCallback(() => {
    if (busy) return;
    if (dirty) dialog.current?.showModal();
    else leave();
  }, [busy, dialog, dirty, leave]);

  const allowDocumentExit = useCallback(() => {
    leaving.current = true;
  }, []);

  useEffect(() => {
    const editorPath = window.location.pathname;
    if (window.history.state?.[historyMarker]) guardActive.current = true;

    function handleBack(event: PopStateEvent) {
      // The extra history entry returns to the editor before leaving the route.
      if (!guardActive.current || window.location.pathname !== editorPath || event.state?.[historyMarker]) return;
      if (!leaving.current && (dirty || busy)) {
        protectHistory();
        if (!busy && !dialog.current?.open && !deleteDialog.current?.open) dialog.current?.showModal();
        return;
      }
      guardActive.current = false;
      leaving.current = true;
      goToWorkspace();
    }

    function confirmUnload(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = true;
    }

    window.addEventListener("popstate", handleBack);
    if (dirty || busy) window.addEventListener("beforeunload", confirmUnload);
    return () => {
      window.removeEventListener("popstate", handleBack);
      window.removeEventListener("beforeunload", confirmUnload);
    };
  }, [busy, deleteDialog, dialog, dirty, goToWorkspace, protectHistory]);

  return { allowDocumentExit, leave, protectHistory, requestLeave };
}
