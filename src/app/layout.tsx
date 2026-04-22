import type { Metadata } from "next";
import { DM_Sans, Inter } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  /* Display only — brand guide: 300 for headings */
  weight: ["300"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Motif — style extraction",
  description: "Turn references into a single-sheet aesthetic brief.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${dmSans.variable} ${inter.variable} font-sans text-[15px] font-normal leading-relaxed text-motif-ink antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
