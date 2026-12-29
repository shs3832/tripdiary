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
      <strong>제목, 메모, 링크가 함께 삭제됩니다.</strong>
      <p>삭제한 노트는 복구할 수 없습니다.</p>
      {hasDraft && <p>편집 중인 내용도 저장되지 않습니다.</p>}
    </TripDeleteWarning>
  );
}
