import Image from "next/image";
import styles from "./paper-feedback.module.css";

export function PaperIllustration({ name }: { name: "no-trips" | "no-schedule" | "not-found" }) {
  const size = name === "no-trips" ? 120 : 96;

  return (
    <Image
      className={styles.illustration}
      src={`/paper/illustrations/${name}.svg`}
      alt=""
      width={size}
      height={size}
      unoptimized
    />
  );
}
