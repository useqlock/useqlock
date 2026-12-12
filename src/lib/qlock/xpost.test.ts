import { test } from "node:test";
import assert from "node:assert/strict";
import { combine, judgePost, mirrorNote, mirrorSource, parseFx, parseOembed, parseSyndication, parseVx, type PostData } from "./xpost";

const claim = { handle: "project", signer: "0x00000000000000000000000000000000000000aa", registry: "0x00000000000000000000000000000000000000bb", chainId: 4663 };
const line = "QLOCK proof | chain 4663 | registry 0x00000000000000000000000000000000000000BB | signer 0x00000000000000000000000000000000000000Aa | handle @Project";
const post = (p: Partial<PostData>): PostData => ({ author: "project", text: line, createdAt: null, id: "1", accountId: null, edited: false, ...p });

test("judgePost: proven only for the current author handle with the full proof line (letter case free)", () => {
  assert.equal(judgePost(post({}), claim), "proven");
  assert.equal(judgePost(post({ author: "PROJECT" }), claim), "proven");
  assert.equal(judgePost(post({ text: `gm\n${line}\nthanks` }), claim), "proven");
  assert.equal(judgePost(post({ author: "pr0ject" }), claim), "wrong-author");
  assert.equal(judgePost(post({ author: "project_" }), claim), "wrong-author");
});

test("judgePost: a missing or different part of the proof line is not a proof", () => {
  assert.equal(judgePost(post({ text: line.replace("QLOCK proof", "proof") }), claim), "incomplete");
  assert.equal(judgePost(post({ text: line.replace("chain 4663", "chain 46630") }), claim), "incomplete");
  assert.equal(judgePost(post({ text: line.replace("handle @Project", "handle @Project2") }), claim), "incomplete");
  assert.equal(judgePost(post({ text: line.replace("signer 0x", "signer 0x1") }), claim), "incomplete"); // longer hex run
  assert.equal(judgePost(post({ text: line.replace(/registry 0x[0-9a-fA-F]+/, "registry 0x0000000000000000000000000000000000000001") }), claim), "incomplete");
  assert.equal(judgePost(post({ text: "my signer is 0x00000000000000000000000000000000000000aa" }), claim), "incomplete");
});

test("parseOembed reads the current author from author_url and the text from the first paragraph", () => {
  const body = {
    url: "https://x.com/Project/status/77",
    author_url: "https://x.com/Project",
    html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">QLOCK proof | chain 4663 &amp; more<br>line two</p>&mdash; P (@Project) <a href="https://x.com/Project/status/77">Dec 12</a></blockquote>',
  };
  const p = parseOembed(body, "77");
  assert.equal(p?.author, "Project");
  assert.equal(p?.text, "QLOCK proof | chain 4663 & more\nline two");
  assert.equal(parseOembed({ ...body, url: "https://x.com/Project/status/78" }, "77"), null);
  assert.equal(parseOembed({ ...body, author_url: "https://evil.example/Project" }, "77"), null);
  assert.equal(parseOembed({ error: "x" }, "77"), null);
});

test("parseSyndication gives the numeric account id, time and edit flag; mirrors parse too", () => {
  const s = parseSyndication({ id_str: "20", text: "hi", created_at: "2006-03-21T20:50:14.000Z", isEdited: false, user: { screen_name: "jack", id_str: "12" } });
  assert.deepEqual(s, { author: "jack", text: "hi", createdAt: 1142974214, id: "20", accountId: "12", edited: false });
  assert.equal(parseSyndication({ text: "x" }), null);
  assert.equal(parseFx({ tweet: { id: "20", raw_text: { text: "hi" }, created_timestamp: 5, author: { screen_name: "jack", id: "12" } } })?.accountId, "12");
  assert.equal(parseFx({ code: 404 }), null);
  assert.equal(parseVx({ user_screen_name: "jack", text: "hi", date_epoch: 5, tweetID: "20" })?.author, "jack");
});

test("combine: authors that disagree between sources fail; missing fields are filled from the second source", () => {
  const a = post({ author: "project", accountId: null, createdAt: null });
  const b = post({ author: "Project", accountId: "9", createdAt: 7 });
  const c = combine([a, b]);
  assert.equal(c?.disagree, false);
  assert.equal(c?.post.accountId, "9");
  assert.equal(c?.post.createdAt, 7);
  assert.equal(combine([a, post({ author: "other" })])?.disagree, true);
  assert.equal(combine([]), null);
});

test("mirrorSource names a mirror only when no X endpoint answered", () => {
  assert.equal(mirrorSource([]), null);
  assert.equal(mirrorSource(["cdn.syndication.twimg.com"]), null);
  assert.equal(mirrorSource(["publish.x.com (embed)", "cdn.syndication.twimg.com"]), null);
  assert.equal(mirrorSource(["api.vxtwitter.com"]), "api.vxtwitter.com");
  assert.match(mirrorNote("api.fxtwitter.com"), /^Read from api\.fxtwitter\.com: X's own endpoints did not answer\.$/);
});
