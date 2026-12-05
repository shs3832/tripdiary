import { GoogleLoginButton } from "./google-login-button";
import styles from "./page.module.css";

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <h1>Trip Diary</h1>
        <p>가고 싶은 곳을 모아 나만의 여행을 계획해요.</p>
        <GoogleLoginButton />
      </div>
    </main>
  );
}
