import Image from "next/image";
import styles from "./paper-wordmark.module.css";

export function PaperWordmark({ variant = "header", decorative = false }: {
  variant?: "header" | "login";
  decorative?: boolean;
}) {
  return (
    <Image
      className={`${styles.wordmark} ${styles[variant]}`}
      src="/paper/trip-diary-wordmark.svg"
      alt={decorative ? "" : "Trip Diary"}
      width={273}
      height={59}
      unoptimized
    />
  );
}
