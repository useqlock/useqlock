"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "@/components/site/Icons";
import { Phone } from "@/components/home/Art";

/* Client pieces of the home page: the rotating hero word, the dark tab panel, the use-case slider, the quote slider and the
   accordion. Each renders its first state on the server, so the page reads the same without JS. */

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The last word of the hero headline: slides up out of a mask and the next slides in, every 2.6 s. */
export function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"in" | "out">("in");
  useEffect(() => {
    if (reduced()) return;
    let t2: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      if (document.hidden) return;
      setPhase("out");
      t2 = setTimeout(() => {
        setI((n) => (n + 1) % words.length);
        setPhase("in");
      }, 450);
    }, 2600);
    return () => {
      clearInterval(t);
      clearTimeout(t2);
    };
  }, [words.length]);
  return (
    <span className="ql-rotmask">
      <span key={i} className={`ql-word ql-rotword ${phase === "out" ? "out" : ""}`}>
        {words[i]}
      </span>
      <span className="sr-only">{words.join(", ")}</span>
    </span>
  );
}

export type Usp = { icon: React.ReactNode; t: string; b: string };
export type Tab = { id: string; label: string; items: Usp[]; art: React.ReactNode };

/** Dark section with a pill tab menu, three facts per tab and an illustration that swaps with a crossfade. */
export function TabPanel({ tabs, cta }: { tabs: Tab[]; cta: React.ReactNode }) {
  const [cur, setCur] = useState(0);
  return (
    <div className="ql-tabs-grid">
      <div className="grid content-start gap-10">
        <div className="ql-tabmenu" role="tablist" aria-label="Where each check runs">
          {tabs.map((t, i) => (
            <button key={t.id} type="button" role="tab" aria-selected={cur === i} aria-controls={`tab-${t.id}`} id={`tabbtn-${t.id}`} className={`ql-tab ${cur === i ? "on" : ""}`} onClick={() => setCur(i)}>
              {t.label}
            </button>
          ))}
        </div>
        {tabs.map((t, i) => (
          <div key={t.id} id={`tab-${t.id}`} role="tabpanel" aria-labelledby={`tabbtn-${t.id}`} hidden={cur !== i} className="ql-tabpane grid gap-8">
            {t.items.map((u) => (
              <div key={u.t} className="ql-usp">
                <span className="ql-usp-ico">{u.icon}</span>
                <div className="grid gap-2">
                  <h3 className="ql-h3">{u.t}</h3>
                  <p className="ql-usp-p">{u.b}</p>
                </div>
              </div>
            ))}
          </div>
        ))}
        <div>{cta}</div>
      </div>
      <div className="ql-tabart" aria-hidden="true">
        {tabs.map((t, i) => (
          <div key={t.id} className={`ql-tabart-item ${cur === i ? "on" : ""}`}>
            {t.art}
          </div>
        ))}
      </div>
    </div>
  );
}

export type Slide = { tab: string; t: string; b: string; href: string; link: string; art: React.ReactNode };

/** Use-case slider: dark text card + dark art card, round prev/next buttons, a grey tab bar under it (300 ms slide, loop). */
export function UseCaseSlider({ slides }: { slides: Slide[] }) {
  const [cur, setCur] = useState(0);
  const n = slides.length;
  const go = (k: number) => setCur(((k % n) + n) % n);
  return (
    <div className="grid gap-5">
      <div className="ql-slider" aria-roledescription="carousel" aria-label="What QLOCK is for">
        <div className="ql-slider-track" style={{ transform: `translateX(-${cur * 100}%)` }}>
          {slides.map((s, i) => (
            <div key={s.tab} className="ql-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} aria-hidden={cur !== i}>
              <div className="ql-slide-text">
                <div className="grid content-start gap-4">
                  <h3 className="ql-h3 text-white">{s.t}</h3>
                  <p className="ql-usp-p max-w-[440px]">{s.b}</p>
                  <Link href={s.href} className="ql-textlink" tabIndex={cur === i ? 0 : -1}>
                    {s.link}
                  </Link>
                </div>
                <div className="flex gap-3">
                  <button type="button" className="ql-round" aria-label="Previous" onClick={() => go(cur - 1)} tabIndex={cur === i ? 0 : -1}>
                    <span className="inline-flex rotate-180">
                      <ArrowRight size={16} />
                    </span>
                  </button>
                  <button type="button" className="ql-round" aria-label="Next" onClick={() => go(cur + 1)} tabIndex={cur === i ? 0 : -1}>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
              <div className="ql-slide-art" aria-hidden="true">
                {s.art}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="ql-tabbar" role="tablist" aria-label="Use cases">
        {slides.map((s, i) => (
          <button key={s.tab} type="button" role="tab" aria-selected={cur === i} className={`ql-tabbar-item ${cur === i ? "on" : ""}`} onClick={() => go(i)}>
            {s.tab}
          </button>
        ))}
      </div>
    </div>
  );
}

export type Quote = { who: string; what: string; q: string };

/** Full-bleed quote slider (QLOCK's own plain statements, never testimonials): big quote, round buttons, dots. */
export function QuoteSlider({ quotes, avatar }: { quotes: Quote[]; avatar: React.ReactNode }) {
  const [cur, setCur] = useState(0);
  const n = quotes.length;
  const go = (k: number) => setCur(((k % n) + n) % n);
  return (
    <div className="ql-quotes">
      <div className="ql-slider">
        <div className="ql-slider-track" style={{ transform: `translateX(-${cur * 100}%)` }}>
          {quotes.map((q, i) => (
            <figure key={q.q} className="ql-quote" aria-hidden={cur !== i}>
              <figcaption className="flex items-center gap-4">
                {avatar}
                <span className="grid">
                  <span className="text-[16px] font-semibold text-white">{q.who}</span>
                  <span className="text-[16px] text-white/85">{q.what}</span>
                </span>
              </figcaption>
              <blockquote className="ql-quote-text">&ldquo;{q.q}&rdquo;</blockquote>
            </figure>
          ))}
        </div>
      </div>
      <div className="ql-quote-ctrl">
        <button type="button" className="ql-round" aria-label="Previous statement" onClick={() => go(cur - 1)}>
          <span className="inline-flex rotate-180">
            <ArrowRight size={16} />
          </span>
        </button>
        <button type="button" className="ql-round" aria-label="Next statement" onClick={() => go(cur + 1)}>
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="ql-dots" role="tablist" aria-label="Statements">
        {quotes.map((q, i) => (
          <button key={q.q} type="button" role="tab" aria-selected={cur === i} aria-label={`Statement ${i + 1}`} className={cur === i ? "on" : ""} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}

export type AccItem = { icon: React.ReactNode; t: string; b: string; href: string; link: string; screen: React.ReactNode };

/** Light accordion: the open item is a white card with a shadow, the others are grey rows; the phone screen swaps with it. */
export function ResultAccordion({ items }: { items: AccItem[] }) {
  const [cur, setCur] = useState(0);
  return (
    <div className="ql-acc-grid">
      <div className="grid content-start gap-1">
        {items.map((it, i) => (
          <div key={it.t} className={`ql-accitem ${cur === i ? "on" : ""}`}>
            <button type="button" className="ql-accitem-head" aria-expanded={cur === i} onClick={() => setCur(i)}>
              <span className="ql-accitem-ico">{it.icon}</span>
              <span className="ql-accitem-t">{it.t}</span>
            </button>
            <div className="ql-accitem-body" hidden={cur !== i}>
              <p>{it.b}</p>
              <Link href={it.href} className="ql-textlink-dark">
                {it.link}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <div className="ql-acc-phone">
        <Phone light>
          {items.map((it, i) => (
            <div key={it.t} className={`ql-screen ${cur === i ? "on" : ""}`} aria-hidden={cur !== i}>
              {it.screen}
            </div>
          ))}
        </Phone>
      </div>
    </div>
  );
}
