"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { readTripSession } from "../data/auth-api";
import styles from "../presentation/trip-page.module.css";

const LeaveTripSession = createContext(() => window.location.replace("/login"));

export function useLeaveTripSession() {
  return useContext(LeaveTripSession);
}

export function TripSession({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"checking" | "ready" | "error" | "leaving">("checking");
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
    window.location.replace("/login");
  }, []);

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
          window.location.reload();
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
      if (leaving.current) leave();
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
        {authenticated && children}
      </div>
      {status === "checking" && <p className={styles.sessionStatus} role="status">로그인 상태를 확인하는 중…</p>}
      {status === "error" && (
        <div className={styles.sessionStatus}>
          <p role="alert">로그인 상태를 확인하지 못했어요.</p>
          <button type="button" className={styles.retry} onClick={recheck}>다시 시도</button>
        </div>
      )}
    </LeaveTripSession.Provider>
  );
}
