"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ReadingList } from "@/components/reading/FurtherReading";
import { lookUpCompany, useDesk, useLookup, type CompanyReply } from "@/lib/desk";
import { bookStyle } from "@/lib/format";
import { DESK_OPEN } from "@/lib/site";
import type { Ground, OwnPage } from "@/lib/workshop/companies";
import { byGround, groundsOf } from "@/lib/workshop/grounds";
import { AskBtn } from "./ui";

const EXAMPLES = ["Razorpay", "Swiggy", "Zerodha", "Netflix", "Stripe", "Uber"];
/** The Workshop's own cloth, for a company without a colour. */
const PLAIN = "#1f7a52";
/** Subjects that get a section of their own. The rest of the posts share the last one. */
const SECTIONS = 6;

type Props = { grounds: Ground[]; trades: Ground[]; anyTrade: OwnPage[] };

/** Looks a company up and lays out what its engineers write about beside our own pages on it. */
export function CompanyBrief({ grounds, trades, anyTrade }: Props) {
  const open = useDesk();
  const [who, setWho] = useState("");
  const { asking, reply, error, look, stop } = useLookup<CompanyReply>();

  const find = async (name: string) => {
    if (asking || name.length < 2) return;
    setWho(name);
    // The name goes in the address, so that a brief can be opened again or sent to someone.
    if (await look(name, (signal) => lookUpCompany(name, signal))) window.history.replaceState(null, "", `?${new URLSearchParams({ who: name })}`);
  };

  // A brief someone was sent, as soon as they may see it: at once with the plan, or when they have bought it here.
  useEffect(() => {
    const named = open && new URLSearchParams(location.search).get("who")?.trim();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what the page was opened with
    if (named) void find(named);
  }, [open]);

  if (!DESK_OPEN) {
    return <p className="mx-auto max-w-[96rem] px-5 pb-24 text-lg text-fg-muted sm:px-8">The desk is closed on this copy of the site, so it cannot look companies up.</p>;
  }

  return (
    <>
      <div className="mx-auto max-w-[96rem] px-5 pb-16 sm:px-8">
        <div className="slip max-w-[46rem]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void find(who.trim());
            }}
            className="flex flex-wrap gap-2.5"
          >
            <input value={who} onChange={(e) => setWho(e.target.value)} readOnly={!!asking} maxLength={80} placeholder="Its name, or its address: stripe.com" aria-label="The company’s name or web address" autoComplete="organization" enterKeyHint="search" className="field h-12 min-w-0 flex-[1_1_16rem] px-4 read-only:opacity-60" />
            <AskBtn asking={!!asking} ready={who.trim().length >= 2} stop={stop}>
              Find their writing
            </AskBtn>
          </form>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-fg-muted">
            <span>For example:</span>
            {EXAMPLES.map((name) => (
              <button key={name} type="button" onClick={() => void find(name)} aria-disabled={!!asking} className="link aria-disabled:opacity-60">
                {name}
              </button>
            ))}
          </p>
          <div aria-live="polite">
            {asking && (
              <div className="mt-8">
                <p className="text-fg-muted">Finding {asking} and what its engineers have written. This takes about ten seconds.</p>
                <span className="auth-progress" aria-hidden />
              </div>
            )}
            {error && <p className="mt-8 text-bad">{error}</p>}
            {reply && <p className="sr-only">{`${reply.name}: ${reply.posts.length} posts found.`}</p>}
          </div>
        </div>
      </div>
      {reply && <Brief company={reply} grounds={grounds} trades={trades} anyTrade={anyTrade} />}
    </>
  );
}

function Brief({ company, grounds, trades, anyTrade }: Props & { company: CompanyReply }) {
  const piles = byGround(company.posts, grounds);
  const sections = piles.filter((pile) => pile.ground).slice(0, SECTIONS);
  const rest = piles.filter((pile) => !sections.includes(pile)).flatMap((pile) => pile.posts);
  const near = groundsOf(company.fields.join(", "), trades);
  const close = near.length ? near.slice(0, 2).flatMap((trade) => trade.pages) : anyTrade;

  return (
    <article aria-labelledby="company" style={bookStyle(company.colour ?? PLAIN)}>
      <header className="mx-auto grid max-w-[96rem] gap-x-14 gap-y-8 border-t border-line px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <Cover name={company.name} domain={company.domain} />
        <div className="min-w-0">
          <p className="lead max-w-[44rem]">{company.about}</p>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
            <a href={`https://${company.domain}/`} target="_blank" rel="noopener noreferrer" className="link">
              {company.domain}
            </a>
            {company.careers && (
              <a href={company.careers} target="_blank" rel="noopener noreferrer" className="link">
                Jobs there
              </a>
            )}
          </p>
          <h3 className="head mt-10 text-xl">Practise something close to what they build</h3>
          <OwnPages pages={[...new Map(close.map((page) => [page.href, page])).values()]} className="mt-3 max-w-[44rem] sm:columns-2 sm:gap-x-10" />
        </div>
      </header>
      <div className="mx-auto max-w-[96rem] space-y-14 border-t border-line px-5 py-14 sm:space-y-20 sm:px-8 sm:py-20">
        {sections.map(({ ground, posts }, i) => (
          <Subject key={ground!.name} id={`ground-${i}`} title={ground!.name} posts={posts} pages={ground!.pages.slice(0, posts.length > 1 ? 3 : 2)} />
        ))}
        {rest.length > 0 && <Subject id="ground-rest" title={sections.length ? "Also from their engineers" : "From their engineers"} posts={rest} />}
        {!company.posts.length && (
          <p className="max-w-[44rem] text-lg text-fg-muted">
            The desk found nothing written by their engineers. Many companies publish nothing. What the job advert asks for is then the best guide to what they will ask about.
          </p>
        )}
        <p className="max-w-[44rem] text-[0.875rem] leading-relaxed text-fg-subtle">
          The name you typed went to context.dev, which found all this; who you are did not. {company.name} has nothing to do with this site, and has not checked this page.
        </p>
      </div>
    </article>
  );
}

/** A plain book bound in the company's colour. Its name is set as wide as its longest word allows. */
function Cover({ name, domain }: { name: string; domain: string }) {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  return (
    <div className="cloth relative flex aspect-[4/5] w-full max-w-[19rem] flex-col justify-between overflow-hidden p-6 pl-9 text-on-book max-sm:max-w-[14rem]" style={{ containerType: "inline-size" }}>
      <span className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/25 to-transparent" aria-hidden />
      <h2 id="company" className="spine break-words" style={{ fontSize: `min(27cqw, ${(210 / longest).toFixed(1)}cqw)` }}>
        {name}
      </h2>
      <span>
        <span className="mb-3 block h-[3px] w-10 bg-current" aria-hidden />
        <span className="block truncate font-medium">{domain}</span>
      </span>
    </div>
  );
}

/** Their posts on one subject, then ours. On a wide screen ours sit on the left, under the subject's name. */
function Subject({ id, title, posts, pages }: { id: string; title: string; posts: CompanyReply["posts"]; pages?: OwnPage[] }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:grid-rows-[auto_1fr]">
      <h2 id={id} className="display text-[clamp(1.75rem,3vw,2.5rem)]">
        {title}
      </h2>
      <ReadingList items={posts.map(({ url, title, about, site }) => ({ url, title, note: about, source: site }))} className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" />
      {pages && (
        <div className="lg:max-w-[24rem]">
          <p className="mb-2 text-fg-muted">Here on the same ground</p>
          <OwnPages pages={pages} />
        </div>
      )}
    </section>
  );
}

const OwnPages = ({ pages, className }: { pages: OwnPage[]; className?: string }) => (
  <ul className={className}>
    {pages.map((page) => (
      <li key={page.href} style={bookStyle(page.accent)} className="break-inside-avoid border-t border-line">
        <Link href={page.href} className="row-link row-flush group block py-2.5">
          <span className="link-of-group font-semibold">{page.title}</span>
          <span className="block text-[0.9375rem] text-fg-subtle">{page.where}</span>
        </Link>
      </li>
    ))}
  </ul>
);
