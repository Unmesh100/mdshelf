import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono, Literata } from "next/font/google";
import { Header } from "@/components/Header";
import { SmoothScroll } from "@/components/SmoothScroll";
import { PaidGate } from "@/components/billing/PaidGate";
import { PaymentReturn } from "@/components/billing/PaymentReturn";
import { ACCOUNT_KEYS, OPEN_PATHS } from "@/lib/access";
import { getNavigation } from "@/lib/content";
import { SITE } from "@/lib/site";
import { Reveals } from "@/components/Reveals";
import { SoundBoard } from "@/components/SoundBoard";
import "./globals.css";

// Archivo letters the spines, headings and controls; Literata is the reading face; Geist Mono is for code.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const literata = Literata({ subsets: ["latin"], style: ["normal"], axes: ["opsz"], variable: "--font-literata", display: "swap" });
// The italic and the code face are not needed for the first screen, so they are not preloaded.
const literataItalic = Literata({ subsets: ["latin"], style: ["italic"], axes: ["opsz"], variable: "--font-literata-italic", display: "swap", preload: false });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  title: {
    default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  metadataBase: new URL(SITE.url),
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: SITE.name, images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Six clothbound books on a shelf" }] },
  twitter: { card: "summary_large_image" },
};

const jsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
}).replace(/</g, "\\u003c");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1011" },
  ],
};

// Decides before paint whether this page is shown or the plan is (see components/billing/PaidGate.tsx), so neither flashes by.
const accessScript = `(function(){var d=document.documentElement,ok=${OPEN_PATHS}.test(location.pathname);try{if(!ok){var a=JSON.parse(localStorage.getItem('${ACCOUNT_KEYS.account}')||'null');ok=!!(localStorage.getItem('${ACCOUNT_KEYS.tokens}')&&a&&a.isPaid===true)}}catch(e){}d.dataset.access=ok?'open':'locked'})();`;

// Runs before paint so the saved / system theme is applied without a flash.
const themeScript = `${accessScript}(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;document.documentElement.dataset.audio=localStorage.getItem('sound')==='off'?'off':'on';if(location.pathname==='/'&&!sessionStorage.getItem('opened')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){var r=document.documentElement;r.dataset.intro='';sessionStorage.setItem('opened','1');setTimeout(function(){delete r.dataset.intro},2600)}}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const nav = getNavigation();
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${literata.variable} ${literataItalic.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes to <body>
          before React hydrates; that mismatch is harmless, so don't warn about it. */}
      <body className="min-h-dvh" suppressHydrationWarning>
        {/* First in <body>, not in <head>: Netlify adds a comment to the head of every page, and React
            would then fail to match a script of ours there and draw the whole page again. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <SmoothScroll />
        <SoundBoard />
        <PaymentReturn />
        <Reveals />
        <a
          href="#main"
          className="btn-ink skip-link"
        >
          Skip to content
        </a>
        <Header nav={nav} />
        <PaidGate>{children}</PaidGate>
      </body>
    </html>
  );
}
