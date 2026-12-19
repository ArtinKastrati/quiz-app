import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const display = Fredoka({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-fredoka", display: "swap" });
const body = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Quizzo", template: "%s · Quizzo" },
  description: "Krijo kuize, luaj live me klasën dhe shiko rezultatet.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3fe" },
    { media: "(prefers-color-scheme: dark)", color: "#120a26" },
  ],
};

// Applies the saved theme (and the holiday look, see lib/season.ts) before
// first paint to avoid a flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}try{var d=new Date();if((d.getMonth()===11||(d.getMonth()===0&&d.getDate()<=10))&&localStorage.getItem('quizzo-festive')!=='off'){document.documentElement.classList.add('festive')}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sq" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans text-[15px]">
        <Script id="theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
        {children}
      </body>
    </html>
  );
}
