import { PaperButtonIcon } from "@/components/paper-button";
import type { TripCard } from "@/types/trip";
import styles from "./trip-card-preview.module.css";

export function TripCardPreview({ card, scheduled = false }: {
  card: Pick<TripCard, "title" | "content" | "links">;
  scheduled?: boolean;
}) {
  const Title = scheduled ? "strong" : "span";
  const Memo = scheduled ? "p" : "span";

  return (
    <>
      <Title className={scheduled ? styles.cardTitle : styles.noteTitle}>{card.title}</Title>
      {card.content && (
        <Memo className={scheduled ? styles.cardMemo : styles.noteDescription}>{card.content}</Memo>
      )}
      {card.links.length > 0 && (
        <span className={styles.linkCount}>
          <PaperButtonIcon className={styles.linkIcon} />
          참고 링크 {card.links.length}개
        </span>
      )}
    </>
  );
}
