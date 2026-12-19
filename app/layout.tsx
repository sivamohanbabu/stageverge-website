import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StageVerge — Interactive Project Marketplace & Code Explorer",
  description:
    "Explore animated white-and-blue engineering projects on stageverge.com. Unlock complete starter code, inspect every file interactively, and download full project archives.",
  openGraph: {
    title: "StageVerge — Interactive Project Marketplace & Code Explorer",
    description:
      "Explore, unlock, inspect project files interactively, and download starter code bundles on StageVerge.",
    type: "website",
    url: "https://stageverge.com",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
