import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ItyantraVE — Virtualization Management | ITYantra",
  description: "Enterprise virtualization management platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Suspense fallback={null}>{children}</Suspense>
      </body>
    </html>
  );
}
