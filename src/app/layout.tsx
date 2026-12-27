import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/providers/StoreProvider";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aranya Organics — Certified Organic Ghee, Teas & Raw Honey",
  description:
    "Farm-direct, lab-tested certified organic Normal A2 Bilona ghee, Turmeric ghee, single-estate Himalayan teas, and raw forest honey.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body className="min-h-screen bg-[#F8F7F1] text-[#26352B] antialiased">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
