import { useEffect, useEffectEvent, useRef } from "react";
import { CardMenuDeleteDialog } from "../presentation/card-menu-delete-dialog";
import type { CardEditBase } from "../workspace-types";
import { useCardDeletion } from "./use-card-deletion";

export function CardMenuDeletion({ tripId, base, onCancel, onDeleted }: {
  tripId: string;
  base: CardEditBase;
  onCancel: (sessionExpired: boolean) => void;
  onDeleted: (verifiedByRead: boolean) => void;
}) {
  const inFlight = useRef(false);
  const leaving = useRef(false);
  const deletion = useCardDeletion(tripId, base, inFlight, (verified) => {
    dismiss();
    onDeleted(verified);
  });

  const expired = Boolean(deletion.state && "signIn" in deletion.state && deletion.state.signIn);

  function dismiss() {
    leaving.current = true;
    if (window.history.state?.cardMenuDelete) window.history.back();
  }

  const handleBack = useEffectEvent((event: PopStateEvent) => {
    if (leaving.current || event.state?.cardMenuDelete) return;
    if (inFlight.current) {
      window.history.pushState({ ...event.state, cardMenuDelete: true }, "");
      return;
    }
    onCancel(expired);
  });

  useEffect(() => {
    function back(event: PopStateEvent) { handleBack(event); }
    window.addEventListener("popstate", back, true);
    return () => window.removeEventListener("popstate", back, true);
  }, []);

  return (
    <CardMenuDeleteDialog
      title={base.card.title}
      state={deletion.state}
      onCancel={() => {
        if (inFlight.current) return;
        dismiss();
        onCancel(expired);
      }}
      onConfirm={deletion.confirm}
      onVerify={deletion.retryVerification}
    />
  );
}
