import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Finanzas en Pareja",
  description: "Nuestras finanzas, planificadas juntos.",
  applicationName: "Finanzas en Pareja",
  appleWebApp: { capable: true, title: "Finanzas", statusBarStyle: "default" },
  icons: { icon: "/icono-192.png", apple: "/icono-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#f5f5f7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
