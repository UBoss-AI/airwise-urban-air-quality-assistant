import type { Metadata } from "next";
import "./globals.css";
import "./airwise.css";

export const metadata: Metadata = {
  title: "Airwise — Better decisions on polluted days",
  description:
    "A clear daily air quality plan for your family, commute, and home.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Airwise — A clearer plan for polluted days",
    description:
      "Live air outlook, personal routines, indoor advice and AI for urban families.",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Airwise — Urban Air Quality Assistant",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
