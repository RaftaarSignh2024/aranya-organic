import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/components/providers/StoreProvider";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#F8F7F1] text-[#26352B] antialiased">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
