// app/layout.tsx
import "./globals.css";
import type { Metadata } from "next";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "EatLight",
  description: "Voice → nutrition estimate → save daily intake",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: "#f7fafc" }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
