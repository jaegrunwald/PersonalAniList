import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { AuthHeader } from "@/components/AuthHeader";

export const metadata: Metadata = {
  title: "PAL Stats",
  description: "Personal anime stats and friend comparisons from MyAnimeList",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body suppressHydrationWarning className="flex min-h-screen flex-col font-sans">
        <header className="border-b border-line">
          <nav className="mx-auto flex w-full max-w-[1600px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <Link href="/" className="font-semibold">
              PAL Stats
            </Link>
            <AuthHeader />
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </body>
    </html>
  );
}
