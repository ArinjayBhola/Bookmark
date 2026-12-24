import type { Metadata } from "next";
import { Kalam } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/query-provider";
import { ClientLayout } from "./client-layout";

const kalam = Kalam({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Terrain Vault",
  description:
    "A private terrain archive for saved mountain discoveries, media, routes, and expedition notes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={kalam.variable}>
      <body className="flex min-h-screen overflow-hidden bg-[var(--background)] font-sans text-[var(--foreground)] antialiased">
        <QueryProvider>
          <ClientLayout>{children}</ClientLayout>
        </QueryProvider>
      </body>
    </html>
  );
}
