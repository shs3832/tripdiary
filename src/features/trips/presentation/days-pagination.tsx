import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import { daysPerPage } from "../trip-days";
import styles from "./days-pagination.module.css";

export function DaysPagination({ count, page, disabled, onChange }: {
  count: number; page: number; disabled?: boolean; onChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(count / daysPerPage);
  if (pageCount <= 1) return null;
  return (
    <nav className={styles.pagination} aria-label="여행 날짜 목록">
      <PaperButton variant="secondary" className={styles.paginationButton}
        disabled={disabled || page === 0} onClick={() => onChange(page - 1)}>
        <PaperButtonIcon className={styles.previousDatesIcon} />
        이전 날짜
      </PaperButton>
      <span>DAY {page * daysPerPage + 1}–{Math.min((page + 1) * daysPerPage, count)}</span>
      <PaperButton variant="secondary" className={styles.paginationButton}
        disabled={disabled || page>= pageCount - 1} onClick={() => onChange(page + 1)}>
        다음 날짜
        <PaperButtonIcon className={styles.nextDatesIcon} />
      </PaperButton>
    </nav>
  );
}
