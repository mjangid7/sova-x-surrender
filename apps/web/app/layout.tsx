import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { cssVariables } from "@surrender/ui";
import { locale } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Surrender",
  description: "A daily relationship app for becoming a good partner.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await locale();
  return (
    <html lang={lang === "hi" ? "hi-Latn" : "en-IN"} style={cssVariables() as CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
