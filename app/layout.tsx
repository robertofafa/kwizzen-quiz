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
  title: "Kwizzen – Speel interactieve online quizzen met je groep",
  description:
    "Speel interactieve quizzen met vrienden, familie of collega’s. Start als host of speler, kies categorieën en rondes. Gratis, leuk en makkelijk via Kwizzen.nl!",
  keywords: [
    "quiz",
    "online quiz",
    "pubquiz",
    "quiz app",
    "quiz spelen",
    "quiz organiseren",
    "interactieve quiz",
  ],
  openGraph: {
    title: "Kwizzen – Speel interactieve online quizzen met je groep",
    description:
      "Organiseer eenvoudig een quizavond online. Gratis, interactief en leuk met vrienden, familie of collega’s.",
    url: "https://www.kwizzen.nl",
    siteName: "Kwizzen",
    locale: "nl_NL",
    type: "website",
  },
  icons: {
    icon: "/favicon.png",       // standaard favicon
    shortcut: "/favicon.png",   // fallback voor oudere browsers
    apple: "/favicon.png",      // iPhones/iPads
  },
  };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
