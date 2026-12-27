"use client";

import { useEffect, useRef, useState } from "react";
import type { TripPeriod } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import { createTrip } from "../data/trips-api";
import { workspacePath } from "../data/workspace-api";
import { TripCreateShell, TripCreateView } from "../presentation/trip-create-view";
import layout from "../presentation/paper-trip-layout.module.css";
import type { TripCreationState } from "../workspace-types";
import { submitCreation, type CreationRequest } from "./creation-request";
import { LogoutButton } from "./logout-button";
import { TripSession } from "./trip-session";

export function TripCreate() {
  return (
    <TripSession renderStatus={(status) => <TripCreateShell>{status}</TripCreateShell>}>
      <TripCreateForm />
    </TripSession>
  );
}

function TripCreateForm() {
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [period, setPeriod] = useState<TripPeriod | null>(null);
  const [submission, setSubmission] = useState<TripCreationState>({ status: "idle" });
  const pending = useRef<CreationRequest | null>(null);
  const submitting = useRef(false);
  const leaving = useRef(false);
  const [signingOut, setSigningOut] = useState(false);
  const busy = submission.status === "pending" || signingOut;
  const dirty = Boolean(title.trim() || destination.trim() || period);

  useEffect(() => {
    if (!dirty && !busy) return;
    function confirmUnload(event: BeforeUnloadEvent) {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", confirmUnload);
    return () => window.removeEventListener("beforeunload", confirmUnload);
  }, [dirty, busy]);

  function clearInputError() {
    if (submission.status === "error" && submission.kind === "input") setSubmission({ status: "idle" });
  }

  async function submit() {
    if (submitting.current || busy || !title.trim() || (submission.status === "error" && submission.kind === "check")) return;
    const body = JSON.stringify({
      title: title.trim(),
      ...(destination.trim() ? { destination: destination.trim() } : {}),
      ...period,
    });
    submitting.current = true;
    setSubmission({ status: "pending" });
    try {
      const result = await submitCreation(pending.current, body, createTrip);
      pending.current = result.pending;
      if (result.kind === "check") {
        setSubmission({ status: "error", kind: "check", message: "내 여행에서 저장 여부를 확인해 주세요." });
      } else if (result.kind === "unknown") {
        setSubmission({ status: "error", kind: "retry", message: "저장 결과를 확인하지 못했어요. 같은 내용으로 다시 시도해 주세요." });
      } else {
        const { id, status, fields } = result.response;
        if (id) {
          leaving.current = true;
          window.location.replace(workspacePath(id));
        } else if (status === 401) {
          setSubmission({ status: "error", kind: "login", message: signInMessage, lockEdits: Boolean(result.pending) });
        } else {
          setSubmission({
            status: "error", kind: result.pending ? "retry" : "input", fields,
            message: status === 400 ? "입력한 내용을 확인해 주세요." : "현재 주소에서 여행을 만들 수 없어요.",
          });
        }
      }
    } finally {
      if (!leaving.current) submitting.current = false;
    }
  }

  return (
    <TripCreateView
      title={title} destination={destination} period={period} submission={submission} busy={busy}
      onTitle={(value) => { setTitle(value); clearInputError(); }}
      onDestination={(value) => { setDestination(value); clearInputError(); }}
      onPeriod={(value) => { setPeriod(value); clearInputError(); }}
      onSubmit={submit}
      canLeave={() => !busy && !submitting.current && (!dirty || window.confirm("입력한 내용을 저장하지 않고 내 여행으로 돌아갈까요?"))}
      logout={<LogoutButton disabled={busy} buttonClassName={layout.logoutButton}
        confirmSignOut={() => !dirty || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")}
        onPendingChange={setSigningOut} onSignedOut={() => { leaving.current = true; }} />}
    />
  );
}
