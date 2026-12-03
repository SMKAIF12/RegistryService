import type { Metadata } from "next";
import "./globals.css";
import ClientProviders from "@/app/shared/providers/ClientProviders";

export const metadata: Metadata = {
  title: "Agent Registry · inFlow Management Portal",
  description: "Mock of the Agents module on the InFlow Registry service",
  icons: { icon: "/inextlabs-head-logo.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&family=JetBrains+Mono:wght@500&display=swap" />
      </head>
      <body className="antialiased">
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
