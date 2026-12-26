import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Irrational",
  description: "Lecture notes and tutorials for university mathematics.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#07090f] text-[#eef1f8] antialiased">{children}</body>
    </html>
  );
}
