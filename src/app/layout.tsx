import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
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
      className={`${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8F8F7] font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
