// Builds public/daily/feed.json for the Daily page (leonsomov.com/daily).
//
// Runs in the deploy workflow before `npm run build`, and on a schedule, so the
// page loads one static file from its own domain instead of fetching ~50 feeds
// through third-party CORS proxies in the browser.
//
// The source list lives in public/daily/index.html (const SOURCES = [...]) and is
// read from there, so there is one place to add or remove a feed.
//
// Run locally:  node scripts/build-daily-feed.mjs
// No dependencies. Never exits non-zero: a bad feed day must not block a deploy.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "public/daily/index.html");
const OUT = path.join(ROOT, "public/daily/feed.json");
const LIVE = "https://leonsomov.com/daily/feed.json";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const DEFAULT_CAP = 15;
const TIMEOUT_MS = 20000;
const CONCURRENCY = 8;

// ---------- sources ----------
async function loadSources() {
  const html = await readFile(PAGE, "utf8");
  const m = html.match(/const SOURCES = \[([\s\S]*?)\n\];/);
  if (!m) throw new Error("SOURCES array not found in " + PAGE);
  const sources = new Function("return [" + m[1] + "];")();
  if (!Array.isArray(sources) || !sources.length) throw new Error("SOURCES is empty");
  return sources;
}

// ---------- text helpers ----------
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(code); } catch { return ""; }
    }
    return Object.hasOwn(NAMED, e.toLowerCase()) ? NAMED[e.toLowerCase()] : all;
  });
}
function unwrap(s) {
  const t = s.trim();
  const cdata = [...t.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)];
  // CDATA is literal markup; anything else is XML-escaped and needs one decode.
  return cdata.length ? cdata.map(c => c[1]).join("") : decodeEntities(t);
}
function toText(markup) {
  return decodeEntities(
    markup
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).replace(/\s+/g, " ").trim();
}
function truncate(s, n) {
  return s.length > n ? s.slice(0, n).trim() + "…" : s;
}
// Feed excerpts carry a lot of boilerplate; strip it so the page reads cleanly.
function cleanExcerpt(text, title) {
  let t = text
    .replace(/\s*The post .{0,300}? (first )?appeared (first )?on .*$/i, "")
    .replace(/\s*(\[(…|\.\.\.)\]|…|\.\.\.)?\s*(Read More|Continue reading|Read on Aeon|Read on Psyche)\b.*$/i, "")
    .replace(/\s*Discussion \| Link\s*$/i, "")
    .replace(/\s*(Watch|Read|Listen) (on|at) (Aeon|Psyche)\s*$/i, "")
    .replace(/\s+- by [^.]{2,80}$/, "")
    .replace(/^Article URL: \S+.*$/i, "")
    .replace(/\s*Comments URL: .*$/i, "")
    .replace(/^arXiv:\S+ Announce Type: \S+ Abstract:\s*/i, "")
    .replace(/\s*\[(…|\.\.\.)\]\s*$/, "…")
    .trim();
  // Excerpt that only repeats the headline (Google News and friends) says nothing.
  const norm = x => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const nt = norm(title), ne = norm(t);
  if (nt && ne.startsWith(nt.slice(0, 40))) {
    t = ne.length - nt.length > 40 && t.length > title.length ? t.slice(title.length).replace(/^[\s\-–—:|.]+/, "") : "";
  }
  return t.length < 25 ? "" : truncate(t, 280);
}
function tag(block, names) {
  for (const name of names) {
    const m = block.match(new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)</" + name + ">", "i"));
    if (m && m[1].trim()) return unwrap(m[1]);
  }
  return "";
}
function attr(el, name) {
  const m = el.match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i"));
  return m ? decodeEntities(m[1] ?? m[2]) : "";
}
function httpUrl(u, base) {
  try {
    const url = new URL(u.trim(), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch { return ""; }
}

// ---------- parsing ----------
function findLink(block, base) {
  const rss = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
  if (rss && rss[1].trim()) return httpUrl(unwrap(rss[1]), base);
  const links = block.match(/<link\b[^>]*\/?>/gi) || [];
  const alt = links.find(l => /rel\s*=\s*["']alternate["']/i.test(l)) || links.find(l => !/\brel\s*=/i.test(l)) || links[0];
  return alt ? httpUrl(attr(alt, "href"), base) : "";
}
function findImage(block, bodyMarkup, base) {
  const candidates = [];
  for (const el of block.match(/<media:thumbnail\b[^>]*>/gi) || []) candidates.push(attr(el, "url"));
  for (const el of block.match(/<media:content\b[^>]*>/gi) || []) {
    const type = attr(el, "type"), medium = attr(el, "medium");
    if (type.startsWith("image/") || medium === "image" || (!type && !medium)) candidates.push(attr(el, "url"));
  }
  for (const el of block.match(/<enclosure\b[^>]*>/gi) || []) {
    if (attr(el, "type").startsWith("image/")) candidates.push(attr(el, "url"));
  }
  const img = bodyMarkup.match(/<img\b[^>]*>/i);
  if (img) candidates.push(attr(img[0], "src"));
  for (const c of candidates) {
    const u = c && httpUrl(c, base);
    // https only: the page is https, plain http images would be blocked as mixed content
    if (u && u.startsWith("https://") && !/feedburner|pixel|\b1x1\b|gravatar/i.test(u)) return u;
  }
  return null;
}
function isVideo(link, bodyMarkup) {
  if (/youtube\.com\/watch|youtu\.be\/|vimeo\.com\/\d/.test(link)) return true;
  return /<iframe[^>]+(?:youtube|vimeo)/i.test(bodyMarkup);
}
function youtubeThumb(link) {
  const m = link.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  return m ? `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` : null;
}

function parseFeed(xml, source) {
  if (!/<(rss|feed|rdf:RDF)\b/i.test(xml.slice(0, 4000))) throw new Error("not a feed");
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  const items = [];
  for (const block of blocks) {
    const title = toText(tag(block, ["title"]));
    const link = findLink(block, source.url);
    if (!title || !link) continue;
    const full = tag(block, ["content:encoded", "content"]);
    const desc = tag(block, ["description", "summary"]) || full;
    const body = desc + " " + full;
    const rawDate = tag(block, ["pubDate", "published", "updated", "dc:date"]);
    const time = rawDate ? Date.parse(rawDate) : NaN;
    const video = isVideo(link, body);
    items.push({
      sourceId: source.id,
      title: truncate(title, 300),
      link,
      excerpt: cleanExcerpt(toText(desc), title),
      date: Number.isFinite(time) ? new Date(time).toISOString() : null,
      image: findImage(block, body, link) || (video ? youtubeThumb(link) : null),
      isVideo: video,
    });
  }
  return capNewest(items, source);
}

function capNewest(items, source) {
  // Newest first before capping: some feeds (Google News) are not in date order.
  items.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return items.slice(0, source.maxItems || DEFAULT_CAP);
}

// ---------- fetching ----------
async function get(url, accept) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "en" },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res;
}

async function fetchDirect(source) {
  const res = await get(source.url, "application/rss+xml, application/atom+xml, application/xml, text/xml, */*");
  return parseFeed(await res.text(), source);
}

// Fallback for the few publishers that block datacenter IPs. A handful of calls
// per run stays far inside rss2json's free limits.
async function fetchViaRss2Json(source) {
  const res = await get("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(source.url), "application/json");
  const data = await res.json();
  if (data.status !== "ok") throw new Error("rss2json: " + (data.message || "bad status"));
  const items = [];
  for (const it of data.items || []) {
    const title = toText(it.title || "");
    const link = httpUrl(it.link || "", source.url);
    if (!title || !link) continue;
    const desc = it.description || it.content || "";
    const time = it.pubDate ? Date.parse(it.pubDate.replace(" ", "T") + "Z") : NaN;
    const video = isVideo(link, desc);
    const thumb = it.thumbnail && httpUrl(it.thumbnail, link);
    const img = desc.match(/<img\b[^>]*>/i);
    const inline = img && httpUrl(attr(img[0], "src"), link);
    const image = [thumb, inline].find(u => u && u.startsWith("https://")) || (video ? youtubeThumb(link) : null);
    items.push({
      sourceId: source.id,
      title: truncate(title, 300),
      link,
      excerpt: cleanExcerpt(toText(desc), title),
      date: Number.isFinite(time) ? new Date(time).toISOString() : null,
      image,
      isVideo: video,
    });
  }
  return capNewest(items, source);
}

// One request at a time per host (four of the sources live on hnrss.org),
// so a burst from this script does not get rate limited.
const hostQueue = new Map();
function fetchSource(source) {
  const host = new URL(source.url).host;
  const run = (hostQueue.get(host) || Promise.resolve()).then(() => fetchSourceNow(source));
  hostQueue.set(host, run.catch(() => {}).then(() => new Promise(r => setTimeout(r, 1500))));
  return run;
}

async function fetchSourceNow(source) {
  let lastErr;
  for (const attempt of [fetchDirect, fetchDirect, fetchViaRss2Json]) {
    try {
      const items = await attempt(source);
      if (items.length) return items;
      lastErr = new Error("0 items");
    } catch (e) {
      lastErr = e;
    }
    await new Promise(r => setTimeout(r, 600));
  }
  throw lastErr;
}

async function loadPrevious() {
  try {
    const res = await get(LIVE + "?t=" + Date.now(), "application/json");
    const data = await res.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

async function pool(list, worker, n) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) await worker(list[i++]);
  }));
}

// ---------- main ----------
async function main() {
  const sources = await loadSources();
  const previous = await loadPrevious();
  const items = [];
  const report = {};

  await pool(sources, async source => {
    try {
      const got = await fetchSource(source);
      items.push(...got);
      report[source.id] = { ok: true, count: got.length };
    } catch (e) {
      // Keep what the last good build had for this source rather than dropping it.
      const kept = previous.filter(p => p.sourceId === source.id);
      items.push(...kept);
      report[source.id] = { ok: false, count: kept.length, error: String(e.message || e).slice(0, 120) };
    }
  }, CONCURRENCY);

  const failed = sources.filter(s => !report[s.id].ok);
  const out = {
    generated: new Date().toISOString(),
    ok: sources.length - failed.length,
    total: sources.length,
    sources: report,
    items,
  };
  await writeFile(OUT, JSON.stringify(out));

  console.log(`daily feed: ${out.ok}/${out.total} sources ok, ${items.length} items`);
  for (const s of failed) console.log(`  failed  ${s.id.padEnd(5)} ${s.name}: ${report[s.id].error} (kept ${report[s.id].count} old)`);
}

main().catch(async e => {
  console.error("daily feed build failed:", e);
  // Leave a valid, empty file so the page shows a clear message instead of a 404.
  try {
    await writeFile(OUT, JSON.stringify({ generated: new Date().toISOString(), ok: 0, total: 0, sources: {}, items: [] }));
  } catch {}
});
