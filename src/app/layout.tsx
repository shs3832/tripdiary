import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "./fonts/pretendard-variable-v1.3.9.woff2",
  weight: "45 920",
  display: "swap",
  variable: "--font-pretendard",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Trip Diary",
  description: "여행 아이디어를 모으고 일정으로 정리하는 여행 노트.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={pretendard.variable}>
      <body>{children}</body>
    </html>
  );
}
