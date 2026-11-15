import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { cssVariables } from "@surrender/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Surrender",
  description: "A daily relationship app for becoming a good partner.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={cssVariables() as CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
