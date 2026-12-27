"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import paperButton from "@/components/paper-button.module.css";
import { PaperPageState } from "@/components/paper-page-state";
import { readTripSession } from "@/features/auth/data/auth-api";

const LeaveTripSession = createContext(() => window.location.replace("/login"));

export function useLeaveTripSession() {
  return useContext(LeaveTripSession);
}

export function TripSession({ children, renderStatus = (status) => status }: {
  children: ReactNode;
  renderStatus?: (status: ReactNode) => ReactNode;
}) {
  const [status, setStatus] = useState<"checking" | "ready" | "error" | "leaving" | "switching">("checking");
  const [authenticated, setAuthenticated] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const checkedUser = useRef<string | null>(null);
  const leaving = useRef(false);

  const leave = useCallback(() => {
    leaving.current = true;
    request.current?.abort();
    if (content.current) content.current.hidden = true;
    setStatus("leaving");
  }, []);

  // Unmount the previous account's forms before navigating so their
  // beforeunload handlers cannot block the session transition.
  useEffect(() => {
    if (status === "leaving") window.location.replace("/login");
    if (status === "switching") window.location.reload();
  }, [status]);

  function recheck() {
    request.current?.abort();
    setStatus("checking");
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;

    async function checkSession() {
      try {
        const user = await readTripSession(controller.signal);
        if (controller.signal.aborted || leaving.current) return;
        if (user === null) {
          leave();
        } else if (checkedUser.current !== null && checkedUser.current !== user) {
          setStatus("switching");
        } else {
          checkedUser.current = user;
          if (content.current) content.current.hidden = false;
          setAuthenticated(true);
          setStatus("ready");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }

    void checkSession();
    return () => controller.abort();
  }, [attempt, leave]);

  useEffect(() => {
    function hideBeforeRestore(event: PageTransitionEvent) {
      // A history snapshot must stay hidden until the session is checked again.
      if (!event.persisted) return;
      request.current?.abort();
      if (content.current) content.current.hidden = true;
    }

    function checkAfterRestore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (leaving.current) window.location.replace("/login");
      else recheck();
    }

    window.addEventListener("pagehide", hideBeforeRestore);
    window.addEventListener("pageshow", checkAfterRestore);
    return () => {
      window.removeEventListener("pagehide", hideBeforeRestore);
      window.removeEventListener("pageshow", checkAfterRestore);
    };
  }, [leave]);

  return (
    <LeaveTripSession.Provider value={leave}>
      <div ref={content} hidden={status !== "ready"}>
        {authenticated && status !== "leaving" && status !== "switching" && children}
      </div>
      {status === "checking" && renderStatus(<PaperPageState loading message="로그인 상태를 확인하는 중…" />)}
      {status === "error" && renderStatus(
        <PaperPageState message="로그인 상태를 확인하지 못했어요.">
          <button type="button" className={paperButton.primary} onClick={recheck}>다시 시도</button>
        </PaperPageState>
      )}
    </LeaveTripSession.Provider>
  );
}
