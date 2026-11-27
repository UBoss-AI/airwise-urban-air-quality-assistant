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
