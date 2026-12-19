import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "KapniSetu · Sugarcane harvest ranking",
  description:
    "Satellite radar crop maturity ranking for cooperative sugar factories in Pune district (eYIC 2026–27 · Team spark #1461).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" data-spot="vermilion" className="h-full" suppressHydrationWarning>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <ThemeProvider>
          <AppHeader />
          <main className="flex-1">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
