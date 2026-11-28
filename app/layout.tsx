import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "tabby",
  description: "Your money, minus the drama. Split trip expenses with friends.",
  applicationName: "tabby",
  appleWebApp: { capable: true, title: "tabby", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#111111",
  viewportFit: "cover", // lets the bottom nav use env(safe-area-inset-bottom) on notched phones
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} antialiased`}>{children}</body>
    </html>
  );
}
