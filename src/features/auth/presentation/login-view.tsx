import type { ReactNode } from "react";
import styles from "./login.module.css";

export function LoginCallbackNotice() {
  return (
    <p className={styles.error} role="alert">
      Google 로그인이 완료되지 않았어요. 다시 시도해 주세요.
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
        <h1>Trip Diary</h1>
        <p>가고 싶은 곳을 모아 나만의 여행을 계획해요.</p>
        <button type="button" onClick={onLogin} disabled={isPending}>
          {isPending ? "Google로 이동 중…" : "Google로 계속하기"}
        </button>
        {status === "idle" && callbackNotice}
        {status === "error" && (
          <p className={styles.error} role="alert">
            Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.
          </p>
        )}
      </div>
    </main>
  );
}
