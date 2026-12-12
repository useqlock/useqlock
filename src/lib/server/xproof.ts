import "server-only";
import { readCappedResponse } from "@/lib/server/capped";
import { cacheGet, cacheSet } from "@/lib/server/cache";
import { combine, excerpt, judgePost, parseFx, parseOembed, parseSyndication, parseVx, type PostData, type ProofStatus } from "@/lib/qlock/xpost";
import { postUrl } from "@/lib/qlock/message";
import { CHAIN } from "@/config/brand";
import { CONTRACTS } from "@/config/contracts";

/*
 * Server side of the X proof check. Browsers cannot read X, so this server fetches the post a claim names, at fixed hosts
 * only: no URL from the visitor is ever fetched, only the numeric post id read from the chain is put into a fixed path.
 * https only, no redirects followed, 6 s timeout, 256 KB cap. X's own embed and syndication endpoints are asked first (both,
 * in parallel); the two read-only mirrors only when neither of those answered. The answer always carries the post link.
 */

type Source = { name: string; url: (id: string, handle: string) => string; parse: (b: unknown, id: string) => PostData | null };

const OFFICIAL: Source[] = [
  { name: "publish.x.com (embed)", url: (id, h) => `https://publish.x.com/oembed?omit_script=1&dnt=true&url=${encodeURIComponent(`https://x.com/${h}/status/${id}`)}`, parse: parseOembed },
  { name: "cdn.syndication.twimg.com", url: (id) => `https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=0`, parse: (b) => parseSyndication(b) },
];
const MIRRORS: Source[] = [
  { name: "api.fxtwitter.com", url: (id) => `https://api.fxtwitter.com/status/${id}`, parse: (b) => parseFx(b) },
  { name: "api.vxtwitter.com", url: (id) => `https://api.vxtwitter.com/i/status/${id}`, parse: (b) => parseVx(b) },
];

const MAX_BYTES = 256 * 1024;

export type XProof = {
  status: ProofStatus;
  postUrl: string | null;
  author: string | null;
  accountId: string | null;
  createdAt: number | null;
  edited: boolean;
  text: string | null;
  sources: string[];
  checkedAt: number;
};

type Fetched = { kind: "post"; post: PostData; source: string } | { kind: "missing" } | { kind: "down" };

async function fetchSource(m: Source, id: string, handle: string): Promise<Fetched> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6_000);
  try {
    const res = await fetch(m.url(id, handle), { redirect: "manual", cache: "no-store", signal: ctrl.signal, headers: { accept: "application/json", "user-agent": "qlock-proof-check/1" } });
    if (res.status === 404 || res.status === 403) return { kind: "missing" };
    if (!res.ok) return { kind: "down" };
    const text = await readCappedResponse(res, MAX_BYTES);
    if (text === null) return { kind: "down" };
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return { kind: "down" };
    }
    const code = (body as { code?: unknown } | null)?.code;
    if (code === 404 || code === 401) return { kind: "missing" };
    const post = m.parse(body, id);
    if (!post) return { kind: "missing" };
    if (post.id && post.id !== id) return { kind: "down" };
    return { kind: "post", post: { ...post, id }, source: m.name };
  } catch {
    return { kind: "down" };
  } finally {
    clearTimeout(timer);
  }
}

export type Fetcher = (m: Source, id: string, handle: string) => Promise<Fetched>;

/** Asks X's two endpoints in parallel, then the mirrors one by one only if neither answered with a post. */
export async function fetchPost(id: string, handle: string, fetcher: Fetcher = fetchSource): Promise<{ posts: PostData[]; sources: string[]; missing: number }> {
  const first = await Promise.all(OFFICIAL.map((m) => fetcher(m, id, handle)));
  const posts: PostData[] = [];
  const sources: string[] = [];
  let missing = 0;
  first.forEach((r) => {
    if (r.kind === "post") {
      posts.push(r.post);
      sources.push(r.source);
    } else if (r.kind === "missing") missing++;
  });
  if (posts.length) return { posts, sources, missing };
  for (const m of MIRRORS) {
    const r = await fetcher(m, id, handle);
    if (r.kind === "post") return { posts: [r.post], sources: [r.source], missing };
    if (r.kind === "missing") missing++;
  }
  return { posts, sources, missing };
}

/** Checks one claim (handle + signer + post id read from the chain). Cached 10 min (1 min when X could not be read). */
export async function checkProof(handle: string, signer: string, postId: bigint, fetcher?: Fetcher): Promise<XProof> {
  const now = Math.floor(Date.now() / 1000);
  const empty = { author: null, accountId: null, createdAt: null, edited: false, text: null, sources: [] as string[], checkedAt: now };
  if (postId === 0n) return { status: "no-post", postUrl: null, ...empty };
  const id = postId.toString();
  const key = `xp:v2:${CONTRACTS.registry.toLowerCase()}:${handle.toLowerCase()}:${signer.toLowerCase()}:${id}`;
  const hit = fetcher ? null : await cacheGet(key);
  if (hit) return JSON.parse(hit) as XProof;
  const f = await fetchPost(id, handle, fetcher);
  const url = postUrl(handle, postId);
  const c = combine(f.posts);
  let out: XProof;
  if (c) {
    const status = c.disagree ? "wrong-author" : judgePost(c.post, { handle, signer, registry: CONTRACTS.registry, chainId: CHAIN.id });
    out = { status, postUrl: url, author: c.post.author, accountId: c.post.accountId, createdAt: c.post.createdAt, edited: c.post.edited, text: excerpt(c.post.text), sources: f.sources, checkedAt: now };
  } else {
    out = { status: f.missing > 0 ? "not-found" : "unreachable", postUrl: url, ...empty };
  }
  if (!fetcher) await cacheSet(key, JSON.stringify(out), out.status === "unreachable" ? 60 : 600);
  return out;
}
