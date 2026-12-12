import { chromium } from "playwright";
import { readFileSync } from "node:fs";
// Usage: node scripts/e2e-setup.mjs http://127.0.0.1:5012 > e2e.json, build and start the site against that node (see the
// internal notes), then: node scripts/e2e-browser.mjs e2e.json (needs playwright and a local Chrome).
// The wallet is injected through EIP-6963 (a MetaMask stand-in that forwards to anvil, plus a Phantom entry that must show
// disabled). X cannot be read for a local chain, so every claim here has no X proof: the run checks that such claims are
// never shown as "signed".
const E = JSON.parse(readFileSync(process.argv[2] ?? "e2e.json", "utf8"));
const BASE = process.env.E2E_BASE ?? "http://localhost:4982";
const ANVIL = process.env.E2E_ANVIL ?? "http://127.0.0.1:5012";
const results = [];
const ok = (name, cond, detail = "") => {
  results.push([cond ? "PASS" : "FAIL", name, detail]);
  console.log(cond ? "PASS" : "FAIL", name, detail ? String(detail).slice(0, 220) : "");
};

const wallet = (acct) => `(() => {
  const ANVIL = ${JSON.stringify(ANVIL)}; const acct = ${JSON.stringify(acct)};
  const fwd = async (method, params) => { const r = await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json()); if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code, data: r.error.data }); return r.result; };
  let chain = "0x1"; window.__log = [];
  const mm = { isMetaMask: true, on() {}, removeListener() {}, async request({ method, params }) {
    window.__log.push(method);
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [acct];
    if (method === "eth_chainId") return chain;
    if (method === "wallet_switchEthereumChain") { if (chain !== "0x1237" && !window.__added) throw Object.assign(new Error("Unrecognized chain"), { code: 4902 }); chain = "0x1237"; return null; }
    if (method === "wallet_addEthereumChain") { window.__added = params[0]; chain = "0x1237"; return null; }
    if (method === "wallet_revokePermissions") return null;
    if (method === "wallet_getCapabilities") throw Object.assign(new Error("not supported"), { code: 4200 });
    if (method === "eth_sendTransaction") { window.__sent = (window.__sent || 0) + 1; return fwd(method, [{ ...params[0], from: acct }]); }
    return fwd(method, params || []);
  } };
  const ph = { isPhantom: true, on() {}, removeListener() {}, async request() { throw new Error("no"); } };
  const announce = () => {
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "1", name: "MetaMask", icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>", rdns: "io.metamask" }, provider: mm }) }));
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "2", name: "Phantom", icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>", rdns: "app.phantom" }, provider: ph }) }));
  };
  window.addEventListener("eip6963:requestProvider", announce); announce();
})();`;

const browser = await chromium.launch({ channel: "chrome" });
async function actor(acct, width = 1280, extra = {}) {
  // bypassCSP: the site's CSP forbids eval, which Playwright's waitForFunction polling needs; the page itself is unchanged.
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, bypassCSP: true, ...extra });
  if (acct) await ctx.addInitScript(wallet(acct));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  return { ctx, page };
}
async function connect(page) {
  await page.click(".ql-header .ql-navconnect");
  await page.waitForSelector(".ql-modal-box");
  const phantomDisabled = await page.locator(".ql-wrow", { hasText: "Phantom" }).first().evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true");
  await page.locator(".ql-wrow", { hasText: "MetaMask" }).first().click();
  await page.waitForSelector(".ql-acct", { timeout: 15000 });
  return phantomDisabled;
}
const fits = async (page) =>
  page.evaluate(() => {
    const h = document.querySelector(".ql-header-bar");
    return h.scrollWidth <= h.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1;
  });
const confirmed = async (page, n) => {
  await page.waitForFunction((k) => (document.querySelector("[data-testid=sent]")?.textContent?.match(/confirmed/g) || []).length >= k, n, { timeout: 60000 });
  return (await page.locator("[data-testid=sent]").textContent()) ?? "";
};
const W = [360, 390, 768, 1024, 1440];

// 1. Dialog, connect (adds the chain), header widths, menu, disconnect
{
  const { ctx, page } = await actor(E.browserWallet);
  for (const w of W) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto(BASE + "/");
    ok(`no horizontal overflow before connect @${w}`, await fits(page));
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  ok("Phantom shown disabled", await connect(page));
  ok("chain added on connect (4663)", (await page.evaluate(() => window.__added?.chainId)) === "0x1237", await page.evaluate(() => JSON.stringify(window.__added ?? null)));
  ok("address chip shows", ((await page.locator(".ql-acct").textContent()) ?? "").toLowerCase().includes(E.browserWallet.slice(2, 5).toLowerCase()));
  for (const w of W) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.reload();
    await page.waitForSelector(".ql-acct");
    ok(`no horizontal overflow after connect @${w}`, await fits(page));
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.click(".ql-acct");
  ok("menu shows ETH balance", ((await page.locator("[data-testid=account-balance]").textContent()) ?? "").includes("ETH"));
  await page.locator(".ql-menu-item", { hasText: "Disconnect" }).click();
  ok("disconnect returns the Connect button", await page.locator(".ql-header .ql-navconnect").isVisible());
  await ctx.close();
}

// 2. Register, SLH-DSA key, announce with signature, announce + revoke + re-announce, dry run from a non-signer
{
  const { ctx, page } = await actor(E.browserWallet);
  await page.goto(BASE + "/announce");
  await connect(page);
  // dry run as an address with no claim: the contract's refusal is shown in words
  await page.fill("[data-testid=ann-token]", E.token);
  await page.locator("[data-testid=step-announce] [data-testid=dry-run] summary").click();
  await page.fill("[data-testid=step-announce] [data-testid=dry-from]", "0x0000000000000000000000000000000000000bad");
  await page.click("[data-testid=step-announce] [data-testid=dry-call]");
  await page.waitForFunction(() => /Would (fail|succeed)/.test(document.querySelector("[data-testid=step-announce] [data-testid=dry-out]")?.textContent ?? ""), null, { timeout: 20000 });
  const dry = await page.locator("[data-testid=step-announce] [data-testid=dry-out]").textContent();
  ok("dry run: announce by a non-signer would fail, in words", /Would fail/.test(dry) && !/0x[0-9a-f]{8}\b/.test(dry), dry);
  ok("proof text has the full proof line", ((await page.locator("[data-testid=proof-text]").textContent()) ?? "").includes(`registry ${E.registry.toLowerCase()} | signer ${E.browserWallet.toLowerCase()}`));
  await page.fill("[data-testid=reg-handle]", "@E2E_Proj");
  await page.click("[data-testid=reg-send]");
  ok("register confirmed", (await confirmed(page, 1)).includes("register"));
  await page.waitForSelector("[data-testid=my-claim]");
  await page.waitForFunction(() => /no valid X proof|X not reachable/.test(document.querySelector("[data-testid=my-claim]")?.textContent ?? ""), null, { timeout: 30000 });
  ok("claim listed with no X proof (a local chain has no X post)", ((await page.locator("[data-testid=my-claim]").first().textContent()) ?? "").includes("no valid X proof"), await page.locator("[data-testid=my-claim]").first().textContent());
  await page.fill("[data-testid=slh-pass]", "e2e passphrase 123");
  await page.click("[data-testid=slh-make]");
  await page.waitForSelector("[data-testid=slh-set]", { timeout: 30000 });
  await page.click("[data-testid=slh-set]");
  ok("SLH-DSA key put on chain", (await confirmed(page, 2)).includes("setSlhKey"));
  await page.waitForFunction(() => document.querySelector("[data-testid=step-slh]")?.textContent?.includes("its encrypted secret key is in this browser"), null, { timeout: 20000 });
  await page.fill("[data-testid=ann-token]", E.token);
  await page.check("[data-testid=ann-withslh]");
  await page.fill("[data-testid=ann-pass]", "e2e passphrase 123");
  await page.click("[data-testid=ann-sign]");
  await page.waitForFunction(() => document.querySelector("[data-testid=step-announce]")?.textContent?.includes("verified here before attaching"), null, { timeout: 60000 });
  await page.click("[data-testid=ann-send]");
  ok("announce with SLH-DSA signature confirmed", (await confirmed(page, 3)).includes("7856-byte SLH-DSA signature"));
  await page.uncheck("[data-testid=ann-withslh]");
  await page.fill("[data-testid=ann-token]", E.lookalike);
  await page.click("[data-testid=ann-send]");
  await confirmed(page, 4);
  const row = page.locator("[data-testid=step-revoke] div", { hasText: E.lookalike.toLowerCase() }).last();
  await row.locator("[data-testid=revoke]").click();
  ok("revoke confirmed", (await confirmed(page, 5)).includes("revoke("));
  await page.fill("[data-testid=ann-token]", E.lookalike);
  await page.click("[data-testid=ann-send]");
  await confirmed(page, 6);
  await page.waitForFunction((t) => [...document.querySelectorAll("[data-testid=step-revoke] div")].some((d) => d.textContent?.includes(t) && d.textContent?.includes("announced v2")), E.lookalike.toLowerCase(), { timeout: 20000 });
  ok("re-announce after revoke is version 2", true);
  ok("six wallet transactions sent", (await page.evaluate(() => window.__sent)) === 6, String(await page.evaluate(() => window.__sent)));
  await ctx.close();
}

// 3. Signer page: SLH-DSA verified in the browser from the transaction log
{
  const { ctx, page } = await actor(null);
  await page.goto(`${BASE}/signer/${E.browserWallet.toLowerCase()}`);
  ok("signer page lists the claim", ((await page.locator("main").textContent()) ?? "").includes("@e2e_proj"));
  await page.locator("[data-testid=slh-verify]").first().click();
  await page.waitForSelector("[data-testid=slh-verify-result]", { timeout: 60000 });
  ok("SLH-DSA signature valid in the browser", (await page.locator("[data-testid=slh-verify-result]").first().getAttribute("data-state")) === "valid", await page.locator("[data-testid=slh-verify-result]").first().textContent());
  await ctx.close();
}

// 4. Check page: claims without X proof never read as "signed"; impostor flagged in red
{
  const { ctx, page } = await actor(null);
  await page.goto(`${BASE}/check?ca=${E.token}&handle=qlteam`);
  await page.waitForSelector("[data-testid=verdict]", { timeout: 60000 });
  const kind = await page.locator("[data-testid=verdict]").getAttribute("data-kind");
  ok("team token without X proof is not 'signed'", kind === "no-proven-signer", kind);
  ok("unproven announcer flagged in red", await page.locator("[data-testid=unproven-announced]").isVisible());
  ok("honest line under the result", ((await page.locator("[data-testid=not-a-guarantee]").textContent()) ?? "").includes("not a safety guarantee"));
  ok("two claims listed for the same handle", (await page.locator("[data-testid=claims] tbody tr").count()) === 2);
  await page.goto(`${BASE}/check?ca=${E.lookalike}&handle=qlteam`);
  await page.waitForSelector("[data-testid=verdict]", { timeout: 60000 });
  ok("look-alike is not 'signed'", (await page.locator("[data-testid=verdict]").getAttribute("data-kind")) !== "signed");
  await page.goto(`${BASE}/check?ca=${E.token}&handle=nobodyhere`);
  await page.waitForSelector("[data-testid=verdict]", { timeout: 60000 });
  ok("unknown handle: not registered", (await page.locator("[data-testid=verdict]").getAttribute("data-kind")) === "no-claims");
  ok("one-click example waits for the first team proof", ((await page.locator("[data-testid=example-state]").textContent()) ?? "").includes("Waiting for the first team proof"));
  await page.goto(`${BASE}/handle/qlteam`);
  ok("handle page lists both registrants", (await page.locator("[data-testid=handle-claims] tbody tr").count()) === 2);
  // QL-2 on the handle page: the proven group comes first, claims without a valid X proof follow under the red label.
  const order = await page.evaluate(() => {
    const pr = document.querySelector("[data-testid=group-proven]");
    const un = document.querySelector("[data-testid=group-unproven]");
    return pr && un ? Boolean(pr.compareDocumentPosition(un) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
  });
  ok("handle page: proven group listed before unproven claims", order === true, String(order));
  ok("handle page: no claim of a local chain is in the proven group", (await page.locator("[data-testid=claims-proven] tbody tr").count()) === 0);
  const label = page.locator("[data-testid=unproven-label]");
  const labelText = (await label.textContent()) ?? "";
  const labelRed = await label.evaluate((el) => el.classList.contains("ql-alert") && getComputedStyle(el).color !== getComputedStyle(document.body).color);
  ok("handle page: red label over unproven claims", labelRed && labelText.includes("@qlteam") && labelText.includes("NO valid X proof: not linked to the account"), labelText);
  const unStatuses = await page.locator("[data-testid=claims-unproven] [data-status]").evaluateAll((els) => els.map((el) => el.getAttribute("data-status")));
  ok("handle page: both unproven claims listed, none 'proven'", unStatuses.length === 2 && unStatuses.every((st) => st !== "proven"), JSON.stringify(unStatuses));
  await page.goto(`${BASE}/signers`);
  ok("event log lists announces and the revoke", ((await page.locator("[data-testid=event-log]").textContent()) ?? "").includes("revoked"));
  await ctx.close();
}

// 4b. Crawlers may read /api/proof and /api/health; footer API links are plain links (no page prefetch of an API route)
{
  const robots = await fetch(`${BASE}/robots.txt`).then((r) => r.text());
  ok("robots.txt allows /api/proof and /api/health, disallows /api/", /Allow: \/api\/proof/.test(robots) && /Allow: \/api\/health/.test(robots) && /Disallow: \/api\//.test(robots), robots.replace(/\n/g, " | "));
  const { ctx, page } = await actor(null);
  const rscApi = [];
  page.on("request", (r) => {
    if (/\/api\/(proof|health)/.test(r.url()) && (r.headers()["rsc"] === "1" || r.url().includes("_rsc="))) rscApi.push(r.url());
  });
  await page.goto(BASE + "/");
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.locator("footer a[href='/api/proof']").hover();
  await page.waitForTimeout(1500);
  ok("footer /api links are not prefetched as pages", rscApi.length === 0, rscApi.join(" "));
  await ctx.close();
}

// 5. Without JavaScript and with reduced motion, content stays visible
{
  const { ctx, page } = await actor(null, 390, { javaScriptEnabled: false });
  await page.goto(BASE + "/");
  ok("home readable without JS", ((await page.locator("[data-testid=what-it-is]").textContent()) ?? "").includes("It locks nothing"));
  ok("no horizontal overflow without JS @390", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await ctx.close();
  const r = await actor(null, 1280, { reducedMotion: "reduce" });
  await r.page.goto(BASE + "/");
  const op = await r.page.evaluate(() => [...document.querySelectorAll("[data-reveal]")].map((el) => Number(getComputedStyle(el).opacity)));
  ok("reduced motion: every reveal block visible", op.length > 0 && op.every((o) => o > 0.99), JSON.stringify(op.slice(0, 6)));
  await r.ctx.close();
}

await browser.close();
const fail = results.filter((r) => r[0] === "FAIL");
console.log(`\n${results.length - fail.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
