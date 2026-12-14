"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    __qlMotion?: boolean;
  }
}

/*
 * Reveal-on-scroll and the hero entrances. Elements are hidden only under html.js
 * (set before paint by MOTION_BOOT) and shown here; a fallback timer shows everything if an observer never fires.
 */
export function Motion() {
  const path = usePathname();
  // The seal turns only while it is on screen; 3D icons lean toward the pointer. Both run with or without html.js.
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seals = new IntersectionObserver((entries) => {
      for (const e of entries) (e.target as HTMLElement).dataset.paused = String(!e.isIntersecting);
    });
    document.querySelectorAll("[data-seal]").forEach((el) => seals.observe(el));
    const cards = [...document.querySelectorAll<HTMLElement>("[data-tilt]")];
    const offs: (() => void)[] = [];
    if (!reduce)
      for (const card of cards) {
        const img = card.querySelector<HTMLElement>(".ql-icon3d img");
        if (!img) continue;
        const move = (ev: PointerEvent) => {
          const r = card.getBoundingClientRect();
          const x = (ev.clientX - r.left) / r.width - 0.5;
          const y = (ev.clientY - r.top) / r.height - 0.5;
          img.style.setProperty("--ry", `${(x * 20).toFixed(1)}deg`);
          img.style.setProperty("--rx", `${(-y * 20).toFixed(1)}deg`);
        };
        const leave = () => {
          img.style.setProperty("--ry", "0deg");
          img.style.setProperty("--rx", "0deg");
        };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        offs.push(() => {
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", leave);
        });
      }
    return () => {
      seals.disconnect();
      offs.forEach((f) => f());
    };
  }, [path]);
  useEffect(() => {
    window.__qlMotion = true;
    const root = document.documentElement;
    if (!root.classList.contains("js")) return;
    const show = (el: Element) => el.classList.add("on");
    requestAnimationFrame(() => document.querySelectorAll(".ql-rise, .ql-seal-in").forEach(show));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      // Reference timing: a block reveals when its top passes 80 % of the viewport height.
      { rootMargin: "0px 0px -20% 0px", threshold: 0 },
    );
    const watch = () => {
      // Children of a [data-stagger] group get an index, so they come in one after another (CSS delay = index x 120 ms).
      document.querySelectorAll("[data-stagger]").forEach((g) =>
        g.querySelectorAll(":scope > [data-reveal]").forEach((el, i) => (el as HTMLElement).style.setProperty("--i", String(i))),
      );
      document.querySelectorAll("[data-reveal]:not(.on)").forEach((el) => io.observe(el));
    };
    watch();
    // Content that arrives later (live data) is picked up too.
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    // Safety nets: blocks already scrolled past or on screen are shown after 2.5 s even if an observer never fired, and
    // everything is shown when the tab goes to the background (a hidden tab must never keep content hidden).
    const fallback = setTimeout(
      () =>
        document.querySelectorAll("[data-reveal]:not(.on), .ql-seal-in").forEach((el) => {
          if (el.getBoundingClientRect().top < innerHeight) show(el);
        }),
      2500,
    );
    const onHide = () => {
      if (document.hidden) document.querySelectorAll("[data-reveal], .ql-seal-in").forEach(show);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      io.disconnect();
      mo.disconnect();
      clearTimeout(fallback);
    };
  }, [path]);
  return null;
}
