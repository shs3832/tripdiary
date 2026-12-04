import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trip Diary",
  description: "여행 아이디어를 모으고 일정으로 정리하는 여행 노트.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
