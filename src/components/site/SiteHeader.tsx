"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { NAV } from "@/config/nav";
import { Wordmark } from "@/components/site/Mark";
import { CloseIcon, MenuIcon } from "@/components/site/Icons";
import { NavWallet } from "@/components/wallet/WalletButton";

/* A sticky light glass bar (translucent white, blur 15, hairline under it): wordmark left, nav links, the black pill Connect right, a menu button on small screens. */
export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const current = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <header className="ql-header">
      <div className="ql-wrap ql-header-bar">
        {/* Small screens, as the reference: menu button left, wordmark, the Connect pill right. */}
        <button type="button" className="ql-iconbtn -ml-2 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
        </button>
        <Link href="/" aria-label="QLOCK home" className="shrink-0">
          <Wordmark light />
        </Link>
        <nav className="ql-nav ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-2 lg:ml-2">
          <NavWallet />
        </div>
      </div>
      {open ? (
        <nav className="ql-nav ql-wrap grid gap-1 border-t border-black/10 pb-5 pt-3 lg:hidden" aria-label="Mobile" onClick={() => setOpen(false)}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
          <Link href="/roadmap">Roadmap</Link>
        </nav>
      ) : null}
    </header>
  );
}
