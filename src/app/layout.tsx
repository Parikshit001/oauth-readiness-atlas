import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "OAuth Readiness Atlas — Integration Setup & Approval Guide",
  description:
    "Evaluate OAuth setup effort, approval bottlenecks, and agent-vs-human execution steps across 100+ apps or investigate any unfamiliar app live.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-stone-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
