import Image from "next/image";
import type { ReactNode } from "react";
import { PaperSpinner } from "@/components/paper-button";
import { PaperWordmark } from "@/components/paper-wordmark";
import styles from "./login.module.css";

export function LoginCallbackNotice() {
  return (
    <p className={styles.error} role="alert">
      Google 로그인이 완료되지 않았습니다. 다시 시도해 주세요.
    </p>
  );
}

export function LoginView({ status, onLogin, callbackNotice }: {
  status: "idle" | "pending" | "error";
  onLogin: () => void;
  callbackNotice: ReactNode;
}) {
  const isPending = status === "pending";
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <Image className={styles.diary} src="/paper/clay-diary.png" alt="" width={180} height={180} preload />
        <h1><PaperWordmark variant="login" /></h1>
        <p className={styles.tagline}>여행 계획과 기록을 한 권에</p>
        <button className={styles.googleButton} type="button" onClick={onLogin} disabled={isPending} aria-busy={isPending || undefined}>
          {isPending ? <PaperSpinner /> : (
            <Image className={styles.googleIcon} src="/paper/google-signin-g.png" alt="" width={200} height={204} unoptimized />
          )}
          {isPending ? "Google로 이동 중…" : "Google로 로그인"}
        </button>
        {status === "idle" && callbackNotice}
        {status === "error" && (
          <p className={styles.error} role="alert">
            Google 로그인을 시작하지 못했습니다. 다시 시도해 주세요.
          </p>
        )}
      </div>
    </main>
  );
}
