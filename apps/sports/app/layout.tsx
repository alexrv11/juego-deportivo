import type { Metadata } from "next";
import { montserrat } from "@gannar/ui/theme";
import "@gannar/ui/globals.css";

export const metadata: Metadata = {
  title: "GANNAR Sports",
  description: "Sports betting platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
