import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Caixa Pudim da Lud",
  description: "Registro diário de vendas, quantidades e faturamento do Pudim da Lud.",
  applicationName: "Caixa Pudim da Lud",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Caixa Pudim",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icone-caixa.svg", type: "image/svg+xml" },
      { url: "/icone-caixa-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/icone-caixa.svg",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = { themeColor: "#121212" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
