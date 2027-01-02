import type { Ref } from "react";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { useDesktopWorkspace } from "./use-desktop-workspace";

export function TripDraftConfirmDialog({ ref, action = "leave", cancelAutoFocus, onConfirm }: {
  ref: Ref<HTMLDialogElement>;
  action?: "leave" | "logout";
  cancelAutoFocus?: boolean;
  onConfirm: () => void;
}) {
  const desktop = useDesktopWorkspace();
  const signingOut = action === "logout";

  return (
    <PaperConfirmDialog
      ref={ref}
      title={signingOut ? "로그아웃하시겠습니까?" : "저장하지 않고 나가시겠습니까?"}
      description="저장하지 않은 내용은 사라집니다."
      cancelLabel="계속 편집"
      cancelAutoFocus={cancelAutoFocus}
      confirmLabel={signingOut ? "로그아웃" : "저장하지 않고 나가기"}
      emphasizeConfirm={!desktop}
      onConfirm={onConfirm}
    />
  );
}
