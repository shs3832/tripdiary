import type { ReactNode } from "react";
import { PaperButtonIcon } from "@/components/paper-button";
import styles from "@/components/paper-dialog.module.css";

export function TripDeleteWarning({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <p className={styles.context}>{title}</p>
      <div className={styles.impact}>
        <PaperButtonIcon className={styles.warningIcon} />
        <div>{children}</div>
      </div>
    </>
  );
}

export function CardDeleteDetails({ title, hasDraft }: { title: string; hasDraft?: boolean }) {
  return (
    <TripDeleteWarning title={title}>
      <strong>제목, 본문, 참고 링크가 함께 삭제돼요.</strong>
      <p>삭제한 카드는 복구할 수 없어요.</p>
      {hasDraft && <p>지금 편집 중인 내용도 저장되지 않아요.</p>}
    </TripDeleteWarning>
  );
}
