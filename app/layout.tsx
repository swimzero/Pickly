import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pickly - 쿠팡 파트너스 첫 발행 준비 도구",
  description: "상품 링크, 글 구조, 광고 표시까지 첫 세팅을 돕는 Pickly MVP입니다."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
