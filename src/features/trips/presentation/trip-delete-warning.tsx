import styles from "@/components/paper-dialog.module.css";

export function deletionTitle(title: string) {
  const last = Array.from(title.trim()).at(-1)?.codePointAt(0);
  const particle = last !== undefined && last >= 0xac00 && last <= 0xd7a3
    ? (last - 0xac00) % 28 === 0 ? "를" : "을"
    : "을(를)";
  return `‘${title}’${particle} 삭제하시겠습니까?`;
}

export function CardDeleteDetails({ hasDraft }: { hasDraft?: boolean }) {
  return (
    <>
      <p className={styles.context}>메모와 링크도 삭제되며 복구할 수 없습니다.</p>
      {hasDraft && <p className={styles.context}>저장하지 않은 내용도 사라집니다.</p>}
    </>
  );
}
