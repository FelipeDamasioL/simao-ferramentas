import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simão Ferramentas",
  description: "Ferramentas e fixação para seus projetos.",
  icons: {
    icon: "/assets/favicon.svg",
    shortcut: "/assets/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
