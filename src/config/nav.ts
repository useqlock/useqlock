export const NAV = [
  { href: "/check", label: "Check a CA" },
  { href: "/signers", label: "Signers" },
  { href: "/announce", label: "Announce" },
  { href: "/docs", label: "How it works" },
  { href: "/evidence", label: "Evidence" },
  { href: "/token", label: "Token" },
] as const;

/** Public routes for the sitemap (signer and handle pages are reached from a check, not listed). */
export const ROUTES = ["/", "/check", "/signers", "/announce", "/docs", "/evidence", "/roadmap", "/token"];
