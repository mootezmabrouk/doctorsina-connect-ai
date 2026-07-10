import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DoctorSina Connect AI",
  description: "Plateforme d'interopérabilité et de migration de données de santé",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <nav className="border-b bg-white px-8 py-3 flex gap-6">
          <a href="/connectors" className="font-medium text-gray-700 hover:text-blue-600">
            Connecteurs
          </a>
          <a href="/imports" className="font-medium text-gray-700 hover:text-blue-600">
            Imports
          </a>
          <a href="/exports" className="font-medium text-gray-700 hover:text-blue-600">
            Exports
          </a>
        </nav>
        {children}
      </body>
    </html>
  );
}