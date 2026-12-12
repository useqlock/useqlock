/*
 * Rules for the X proof check, kept free of I/O so they are unit tested. Browsers cannot read X, so the server fetches the
 * post a claim names and applies judgePost() to what comes back.
 *
 * Sources, in order: X's public embed endpoint (publish.x.com/oembed: current author handle + post text), X's syndication
 * endpoint (cdn.syndication.twimg.com: also the numeric account id and the post time). If they answer that the post is gone,
 * it is not found. Only when neither of them can be reached are two public read-only mirrors (api.fxtwitter.com,
 * api.vxtwitter.com) tried, and the result then names the mirror it was read from. If two sources answer and name different authors,
 * the claim is not proven.
 *
 * A claim (registration) is PROVEN when the post it names:
 *   1. exists and its CURRENT author handle equals the claimed handle (case-insensitive), so a renamed account stops
 *      proving the old handle, and
 *   2. contains the proof line for exactly this claim: "QLOCK proof", "chain 4663", the registry address, the signer
 *      address and "handle @<handle>" (addresses: 0x + 40 hex, any letter case, not part of a longer hex run).
 * The rest of the text is free.
 */

export type PostData = { author: string; text: string; createdAt: number | null; id: string; accountId: string | null; edited: boolean };

export type ProofStatus =
  | "proven" // post by the handle, full proof line inside
  | "wrong-author" // post exists but another account wrote it (or the account was renamed)
  | "incomplete" // post by the handle, proof line missing or for another signer/registry/chain
  | "no-post" // the claim names no post (post id 0)
  | "not-found" // every source that answered says the post does not exist (deleted, protected, or never existed)
  | "unreachable"; // no source answered; nothing is known

function hasAddress(text: string, address: string): boolean {
  const addr = address.toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{40}$/.test(addr)) return false;
  return new RegExp(`(^|[^0-9a-f])0x${addr}(?![0-9a-f])`).test(text);
}

export function judgePost(
  post: PostData,
  claim: { handle: string; signer: string; registry: string; chainId: number },
): Exclude<ProofStatus, "no-post" | "not-found" | "unreachable"> {
  if (post.author.toLowerCase() !== claim.handle.toLowerCase()) return "wrong-author";
  const t = post.text.toLowerCase().replace(/\s+/g, " ");
  const handleRe = new RegExp(`handle @${claim.handle.toLowerCase()}(?![a-z0-9_])`);
  const ok =
    t.includes("qlock proof") && new RegExp(`chain ${claim.chainId}(?![0-9])`).test(t) && hasAddress(t, claim.registry) && hasAddress(t, claim.signer) && handleRe.test(t);
  return ok ? "proven" : "incomplete";
}

const decodeEntities = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, "—");

/** publish.x.com/oembed JSON → PostData. The text is the first <p> of the embed html; the author comes from author_url. */
export function parseOembed(body: unknown, id: string): PostData | null {
  const b = body as { author_url?: unknown; html?: unknown; url?: unknown } | null;
  if (!b || typeof b.author_url !== "string" || typeof b.html !== "string") return null;
  const m = /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})$/.exec(b.author_url);
  if (!m) return null;
  const p = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(b.html);
  if (!p) return null;
  if (typeof b.url === "string" && !b.url.endsWith(`/status/${id}`)) return null;
  return { author: m[1], text: decodeEntities(p[1]), createdAt: null, id, accountId: null, edited: false };
}

/** cdn.syndication.twimg.com/tweet-result JSON → PostData (has the numeric account id). */
export function parseSyndication(body: unknown): PostData | null {
  const b = body as { id_str?: unknown; text?: unknown; created_at?: unknown; isEdited?: unknown; user?: { screen_name?: unknown; id_str?: unknown } } | null;
  if (!b || typeof b.text !== "string" || typeof b.user?.screen_name !== "string") return null;
  const t = typeof b.created_at === "string" ? Date.parse(b.created_at) : NaN;
  return {
    author: b.user.screen_name,
    text: b.text,
    createdAt: Number.isFinite(t) ? Math.floor(t / 1000) : null,
    id: String(b.id_str ?? ""),
    accountId: typeof b.user.id_str === "string" ? b.user.id_str : null,
    edited: b.isEdited === true,
  };
}

/** api.fxtwitter.com/status/<id> JSON → PostData. */
export function parseFx(body: unknown): PostData | null {
  const t = (body as { tweet?: { id?: unknown; text?: unknown; raw_text?: { text?: unknown }; created_timestamp?: unknown; author?: { screen_name?: unknown; id?: unknown } } } | null)?.tweet;
  if (!t || typeof t.author?.screen_name !== "string") return null;
  const text = typeof t.raw_text?.text === "string" ? t.raw_text.text : typeof t.text === "string" ? t.text : null;
  if (text === null) return null;
  return {
    author: t.author.screen_name,
    text,
    createdAt: typeof t.created_timestamp === "number" ? t.created_timestamp : null,
    id: String(t.id ?? ""),
    accountId: t.author.id !== undefined ? String(t.author.id) : null,
    edited: false,
  };
}

/** api.vxtwitter.com/i/status/<id> JSON → PostData. */
export function parseVx(body: unknown): PostData | null {
  const b = body as { user_screen_name?: unknown; text?: unknown; date_epoch?: unknown; tweetID?: unknown } | null;
  if (!b || typeof b.user_screen_name !== "string" || typeof b.text !== "string") return null;
  return { author: b.user_screen_name, text: b.text, createdAt: typeof b.date_epoch === "number" ? b.date_epoch : null, id: String(b.tweetID ?? ""), accountId: null, edited: false };
}

/** Combines the answers of the sources that returned a post: the first one is used, but any author disagreement fails. */
export function combine(posts: PostData[]): { post: PostData; disagree: boolean } | null {
  if (!posts.length) return null;
  const authors = new Set(posts.map((p) => p.author.toLowerCase()));
  const post = { ...posts[0] };
  for (const p of posts.slice(1)) {
    post.accountId ??= p.accountId;
    post.createdAt ??= p.createdAt;
    post.edited ||= p.edited;
  }
  return { post, disagree: authors.size > 1 };
}

/** Short excerpt of a post for display (single line, capped). */
export function excerpt(text: string, max = 260): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

/** Names of X's own endpoints; any other source name is a read-only mirror. */
export const OFFICIAL_SOURCES = ["publish.x.com (embed)", "cdn.syndication.twimg.com"] as const;

/** The mirror a post was read from (sources answered by none of X's own endpoints), or null. */
export function mirrorSource(sources: readonly string[]): string | null {
  if (!sources.length || sources.some((s) => (OFFICIAL_SOURCES as readonly string[]).includes(s))) return null;
  return sources[0];
}

/** The line a badge shows when the post came from a mirror. */
export const mirrorNote = (mirror: string) => `Read from ${mirror}: X's own endpoints did not answer.`;

export const STATUS_WORDS: Record<ProofStatus, string> = {
  proven: "Valid X proof: the post's current author is this handle and it contains the proof line for this chain, registry and signer.",
  "wrong-author": "No valid X proof: the named post was written by a different account (or the account has a different handle now).",
  incomplete: "No valid X proof: the post is by this handle but does not contain the full proof line for this signer.",
  "no-post": "No valid X proof: this claim names no X post yet.",
  "not-found": "No valid X proof: the named post could not be found (deleted, protected, or never existed).",
  unreachable: "Unknown: X could not be read from our server just now. Open the post yourself.",
};
