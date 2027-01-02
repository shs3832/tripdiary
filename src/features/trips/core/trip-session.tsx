"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { PaperButton } from "@/components/paper-button";
import { PaperPageState } from "@/components/paper-page-state";
import { readTripSession } from "@/features/auth/data/auth-api";
import { clearTripDeletionResult } from "../data/trip-deletion-result";
import { TripCreateShell } from "../presentation/trip-create-view";
import { TripsListLoading } from "../presentation/trips-list-view";

const TripSessionContext = createContext<{
  listClient: QueryClient;
  restoreCount: number;
  leave: () => void;
  finishSignOut: () => void;
} | null>(null);

export function useTripSession() {
  const session = useContext(TripSessionContext);
  if (!session) throw new Error("TripSession is required");
  return session;
}

export function useLeaveTripSession() {
  return useTripSession().leave;
}

export function TripSession({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [listClient] = useState(() => new QueryClient());
  const [status, setStatus] = useState<"checking" | "ready" | "error" | "leaving" | "switching">("checking");
  const [authenticated, setAuthenticated] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [restoreCount, setRestoreCount] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const checkedUser = useRef<string | null>(null);
  const leaving = useRef(false);
  const restoring = useRef(false);
  const sessionChannel = useRef<BroadcastChannel | null>(null);

  const leave = useCallback(() => {
    leaving.current = true;
    request.current?.abort();
    if (content.current) content.current.hidden = true;
    listClient.clear();
    clearTripDeletionResult();
    setStatus("leaving");
  }, [listClient]);

  function finishSignOut() {
    sessionChannel.current?.postMessage(null);
    leave();
  }

  // Unmount the previous account's forms before navigating so their
  // beforeunload handlers cannot block the session transition.
  useEffect(() => {
    if (status === "leaving") window.location.replace("/login");
    if (status === "switching") window.location.reload();
  }, [status]);

  const recheck = useCallback(() => {
    request.current?.abort();
    if (content.current) content.current.hidden = true;
    setStatus("checking");
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("trip-diary:session");
    sessionChannel.current = channel;
    channel.onmessage = ({ data }) => {
      if (checkedUser.current !== null && !leaving.current && data !== checkedUser.current) recheck();
    };
    return () => {
      sessionChannel.current = null;
      channel.close();
    };
  }, [recheck]);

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
          listClient.clear();
          clearTripDeletionResult();
          setStatus("switching");
        } else {
          if (checkedUser.current === null) sessionChannel.current?.postMessage(user);
          checkedUser.current = user;
          if (restoring.current) {
            restoring.current = false;
            setRestoreCount((count) => count + 1);
          }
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
  }, [attempt, leave, listClient]);

  useEffect(() => {
    function hideBeforeRestore(event: PageTransitionEvent) {
      // A history snapshot must stay hidden until the session is checked again.
      if (!event.persisted) return;
      restoring.current = true;
      request.current?.abort();
      if (content.current) content.current.hidden = true;
    }

    function checkAfterRestore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      restoring.current = true;
      if (leaving.current) window.location.replace("/login");
      else recheck();
    }

    window.addEventListener("pagehide", hideBeforeRestore);
    window.addEventListener("pageshow", checkAfterRestore);
    return () => {
      window.removeEventListener("pagehide", hideBeforeRestore);
      window.removeEventListener("pageshow", checkAfterRestore);
    };
  }, [recheck]);

  const statusView = status === "checking"
    ? pathname === "/trips" ? <TripsListLoading /> : <PaperPageState loading message="로그인 상태를 확인하는 중…" />
    : status === "error" ? (
        <PaperPageState message="로그인 상태를 확인하지 못했습니다.">
          <PaperButton onClick={recheck}>다시 시도</PaperButton>
        </PaperPageState>
      ) : null;

  return (
    <TripSessionContext.Provider value={{ listClient, restoreCount, leave, finishSignOut }}>
      <QueryClientProvider client={listClient}>
        <div ref={content} hidden={status !== "ready"}>
          {authenticated && status !== "leaving" && status !== "switching" && children}
        </div>
        {statusView && (pathname === "/trips/new" ? <TripCreateShell>{statusView}</TripCreateShell> : statusView)}
      </QueryClientProvider>
    </TripSessionContext.Provider>
  );
}
