import type { Metadata } from "next";
import { montserrat } from "@gannar/ui/theme";
import { QueryProvider } from "../lib/query-provider";
import { Sidebar } from "../components/sidebar";
import "./globals.css";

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
        <QueryProvider>
          <Sidebar />
          <main className="ml-64 min-h-screen p-8">{children}</main>
        </QueryProvider>
      </body>
    </html>
  );
}
