import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono, Literata } from "next/font/google";
import { Header } from "@/components/Header";
import { SmoothScroll } from "@/components/SmoothScroll";
import { getNavigation } from "@/lib/content";
import { SITE } from "@/lib/site";
import "./globals.css";

// Archivo letters the spines, headings and controls; Literata is the reading face; Geist Mono is for code.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const literata = Literata({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-literata", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#15181a" },
  ],
};

// Runs before paint so the saved / system theme is applied without a flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const nav = getNavigation();
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${literata.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes to <body>
          before React hydrates; that mismatch is harmless, so don't warn about it. */}
      <body className="min-h-dvh" suppressHydrationWarning>
        {/* First in <body>, not in <head>: Netlify adds a comment to the head of every page, and React
            would then fail to match a script of ours there and draw the whole page again. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <SmoothScroll />
        <a
          href="#main"
          className="btn-ink sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[200]"
        >
          Skip to content
        </a>
        <Header nav={nav} />
        {children}
      </body>
    </html>
  );
}
