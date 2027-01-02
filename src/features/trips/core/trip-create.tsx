"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { TripPeriod } from "@/types/trip";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { signInMessage } from "@/features/auth/data/auth-api";
import { createTrip } from "../data/trips-api";
import { workspacePath } from "../data/workspace-api";
import { TripCreateView } from "../presentation/trip-create-view";
import layout from "../presentation/paper-trip-layout.module.css";
import type { TripCreationState } from "../workspace-types";
import { submitCreation, type CreationRequest } from "./creation-request";
import { LogoutButton } from "./logout-button";

export function TripCreate() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [period, setPeriod] = useState<TripPeriod | null>(null);
  const [submission, setSubmission] = useState<TripCreationState>({ status: "idle" });
  const pending = useRef<CreationRequest | null>(null);
  const submitting = useRef(false);
  const leaving = useRef(false);
  const leaveDialog = useRef<HTMLDialogElement>(null);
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

  function canLeave() {
    if (busy || submitting.current) return false;
    if (!dirty) return true;
    leaveDialog.current?.showModal();
    return false;
  }

  function discard() {
    leaving.current = true;
    leaveDialog.current?.close();
    router.push("/trips");
  }

  async function submit() {
    if (submitting.current || busy || (submission.status === "error" && submission.kind === "check")) return;
    if (!title.trim()) {
      setSubmission({ status: "error", kind: "input", message: "여행 이름을 입력해 주세요.",
        fields: { title: "여행 이름을 입력해 주세요." } });
      return;
    }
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
        setSubmission({ status: "error", kind: "retry", message: "저장 여부를 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요." });
      } else {
        const { id, status, fields } = result.response;
        if (id) {
          leaving.current = true;
          router.replace(workspacePath(id));
        } else if (status === 401) {
          setSubmission({ status: "error", kind: "login", message: signInMessage, lockEdits: Boolean(result.pending) });
        } else {
          setSubmission({
            status: "error", kind: result.pending ? "retry" : "input", fields,
            message: status === 400 ? "입력한 내용을 확인해 주세요." : "현재 주소에서 여행을 만들 수 없습니다.",
          });
        }
      }
    } finally {
      if (!leaving.current) submitting.current = false;
    }
  }

  return <>
    <TripCreateView
      title={title} destination={destination} period={period} submission={submission} busy={busy}
      onTitle={(value) => { setTitle(value); clearInputError(); }}
      onDestination={(value) => { setDestination(value); clearInputError(); }}
      onPeriod={(value) => { setPeriod(value); clearInputError(); }}
      onSubmit={submit}
      canLeave={canLeave}
      logout={<LogoutButton disabled={busy} buttonClassName={layout.logoutButton}
        hasDraft={dirty}
        onPendingChange={setSigningOut} onSignedOut={() => { leaving.current = true; }} />}
    />
    <PaperConfirmDialog ref={leaveDialog} title="저장하지 않고 나가시겠습니까?"
      description="저장하지 않은 내용은 사라집니다."
      cancelLabel="계속 편집" cancelAutoFocus confirmLabel="저장하지 않고 나가기" onConfirm={discard} />
  </>;
}
