import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { cssVariables } from "@surrender/ui";
import { locale } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "SOVA",
  description:
    "SOVA — a calm relationship app: understand yourself, learn, talk to a coach, and grow together.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await locale();
  return (
    <html lang={lang === "hi" ? "hi-Latn" : "en-IN"} style={cssVariables() as CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
