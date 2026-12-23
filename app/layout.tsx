import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Loft AI 辦公室",
  description: "在你的專屬工作室裡，指派任務給 AI 團隊、追蹤進度、審核成果。",
  icons: { icon: "/logo.webp" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <body>{children}</body>
    </html>
  );
}
