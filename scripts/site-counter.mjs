// Site counter: adds the visit + WhatsApp/call tap counter to every built HTML page, then checks every page has it.
// Runs as the last step of each site's build, so a site cannot deploy without the counter.
// Canonical copy: autonomus-prime/tools/site-counter/site-counter.mjs (copy into each site's scripts/ unchanged).
// Spec: autonomus-prime/content/build-logs/2026-12-16-site-counter-spec.md
//
// Usage: node scripts/site-counter.mjs <built folder> <site domain> [--nojs]
//   default  inline script: one visit per tab session, a tap on any wa.me / api.whatsapp.com / tel: link.
//            Open a site once with ?nocount and that browser is never counted.
//   --nojs   for sites that ship zero JavaScript: a 1x1 image for visits, and WhatsApp/call links routed
//            through theautonomylabs.com/go, which counts and forwards (forwards even if counting fails).
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, basename } from "node:path";

const API = "https://theautonomylabs.com";
const [dir, site, flag] = process.argv.slice(2);
if (!dir || !site) { console.error("usage: site-counter.mjs <folder> <site> [--nojs]"); process.exit(2); }
const nojs = flag === "--nojs";
const MARK = `data-ap-count="${site}"`;
const SKIP = (name, html) => name === "404.html" || /^google[0-9a-f]+\.html$/.test(name) || /http-equiv=["']?refresh/i.test(html);
const SKIP_DIRS = new Set(["node_modules", ".git", "_archive", "tools", ".vercel", ".next"]);

const JS = `<script ${MARK}>(function(){try{var u="${API}/api/count",s="${site}",L=localStorage,S=sessionStorage;` +
  `if(/[?&]nocount/.test(location.search))L.setItem("apNoCount","1");if(L.getItem("apNoCount")||navigator.webdriver)return;` +
  `var b=function(e){navigator.sendBeacon&&navigator.sendBeacon(u,JSON.stringify({s:s,e:e}))};` +
  `if(!S.getItem("apVisit")){S.setItem("apVisit","1");b("visit")}` +
  `document.addEventListener("click",function(v){var a=v.target.closest&&v.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href")||"";` +
  `if(/^https:\\/\\/(wa\\.me|api\\.whatsapp\\.com)\\//.test(h))b("whatsapp");else if(/^tel:/.test(h))b("call")},true)}catch(e){}})();</script>`;
const PIXEL = `<img ${MARK} src="${API}/api/count?s=${encodeURIComponent(site)}&amp;e=visit" alt="" width="1" height="1" loading="eager" style="position:absolute;left:-9999px">`;

const go = (event, href) => `${API}/go?s=${encodeURIComponent(site)}&amp;e=${event}&amp;to=${encodeURIComponent(href.replace(/&amp;/g, "&"))}`;

function walk(d, out = []) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) { if (!SKIP_DIRS.has(n)) walk(p, out); }
    else if (n.endsWith(".html")) out.push(p);
  }
  return out;
}

let added = 0, links = 0;
const missing = [];
for (const file of walk(dir)) {
  let html = readFileSync(file, "utf8");
  if (SKIP(basename(file), html)) continue;
  if (!html.includes(MARK)) {
    if (nojs) html = html.includes("</body>") ? html.replace("</body>", PIXEL + "</body>") : html;
    else html = html.includes("</head>") ? html.replace("</head>", JS + "</head>") : html;
    if (html.includes(MARK)) added++;
  }
  if (nojs) {
    html = html.replace(/href="(https:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^"]*)"/g, (_, h) => (links++, `href="${go("whatsapp", h)}"`));
    html = html.replace(/href="(tel:[^"]*)"/g, (_, h) => (links++, `href="${go("call", h)}"`));
  }
  writeFileSync(file, html);
  if (!html.includes(MARK)) missing.push(file);
}
console.log(`site-counter: ${site}${nojs ? " (no-JS)" : ""}: counter added to ${added} page(s)${nojs ? `, ${links} tap link(s) routed` : ""}`);
if (missing.length) {
  console.error(`site-counter: ${missing.length} page(s) have no counter, refusing to deploy:\n  ` + missing.join("\n  "));
  process.exit(1);
}
