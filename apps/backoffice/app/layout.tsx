import type { Metadata } from "next";
import { montserrat } from "@gannar/ui/theme";
import "@gannar/ui/globals.css";
import { Sidebar } from "../components/sidebar";

export const metadata: Metadata = {
  title: "GANNAR Backoffice",
  description: "Risk management admin panel",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="min-h-screen antialiased">
        <Sidebar />
        <main className="ml-64 min-h-screen p-8">{children}</main>
      </body>
    </html>
  );
}
