#!/usr/bin/env node
// Rebuild cards/index.html and cards/nitin-arvind.vcf from cards/contact.json.
// Edit contact.json, then run: node cards/generate.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const CONTACT = JSON.parse(readFileSync(join(dir, "contact.json"), "utf8"));

const FILE = "nitin-arvind.vcf";
const fullName = [CONTACT.firstName, CONTACT.lastName].filter(Boolean).join(" ");

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const escapeVcard = (s) => String(s)
  .replace(/\\/g, "\\\\")
  .replace(/\r\n|\r|\n/g, "\\n")
  .replace(/;/g, "\\;")
  .replace(/,/g, "\\,");

function fold(line) {
  const encoder = new TextEncoder();
  let out = "", bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += ch;
    bytes += size;
  }
  return out;
}

const fields = [
  "N:" + [CONTACT.lastName, CONTACT.firstName, "", "", ""].map(escapeVcard).join(";"),
  "FN:" + escapeVcard(fullName),
];
if (CONTACT.company) fields.push("ORG:" + escapeVcard(CONTACT.company));
if (CONTACT.title) fields.push("TITLE:" + escapeVcard(CONTACT.title));
fields.push("EMAIL;TYPE=INTERNET,WORK:" + escapeVcard(CONTACT.email));
if (CONTACT.phone) fields.push("TEL;TYPE=CELL,VOICE:" + escapeVcard(CONTACT.phone));
const website = CONTACT.website && /^https?:\/\//i.test(CONTACT.website)
  ? CONTACT.website.replace(/[\r\n]/g, "")
  : "";
if (website) fields.push("URL:" + website);
if (CONTACT.vcardPhoto) {
  const photoBytes = readFileSync(join(dir, CONTACT.vcardPhoto));
  fields.push("PHOTO;ENCODING=b;TYPE=JPEG:" + photoBytes.toString("base64"));
}

const VCARD = ["BEGIN:VCARD", "VERSION:3.0", ...fields, "END:VCARD"].map(fold).join("\r\n") + "\r\n";

const initials = [CONTACT.firstName, CONTACT.lastName]
  .filter(Boolean)
  .map((s) => Array.from(s)[0])
  .join("")
  .toUpperCase();
const role = [CONTACT.title, CONTACT.company].filter(Boolean).join(" · ");
const mail = "mailto:" + CONTACT.email.split("@").map(encodeURIComponent).join("@");

const saveIcon = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.6 20v-1.4A5.4 5.4 0 0 1 8 13.2h2a5.4 5.4 0 0 1 5.4 5.4V20"/><path d="M19 8v8M15 12h8"/></svg>';
const mailIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>';

function detail(href, value, icon) {
  return '<a class="mail" href="' + escapeHtml(href) + '">' + icon
    + '<span class="mail-value">' + escapeHtml(value) + "</span></a>";
}

const details = detail(mail, CONTACT.email, mailIcon)
  + (CONTACT.phone ? detail("tel:" + CONTACT.phone.replace(/[^+0-9]/g, ""), CONTACT.phone, mailIcon) : "")
  + (website ? detail(website, website.replace(/^https?:\/\//i, ""), mailIcon) : "");

const topics = Array.isArray(CONTACT.topics)
  ? CONTACT.topics.filter((t) => t && t.label && Number(t.value) > 0)
  : [];

function topicsChart() {
  if (!topics.length) return "";
  const total = topics.reduce((sum, t) => sum + Number(t.value), 0);
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const gap = 3.8;
  let start = 0;
  const slices = topics.map((topic, i) => {
    const len = (Number(topic.value) / total) * circ;
    const visible = Math.max(len - gap, 1.2);
    const dash = visible.toFixed(2);
    const rest = (circ - visible).toFixed(2);
    const off = (-start).toFixed(2);
    start += len;
    return '<circle class="ring slice-' + (i + 1) + '" cx="50" cy="50" r="' + radius
      + '" style="--dash:' + dash + ";--rest:" + rest + ";--off:" + off + '"></circle>';
  }).join("");
  const aria = "Talk to me about: " + topics.map((t) => t.label + ", " + t.value + "%").join("; ");
  const legend = topics.map((t, i) =>
    "<li><span class=\"swatch slice-" + (i + 1) + "\" aria-hidden=\"true\"></span>"
    + '<span class="legend-label">' + escapeHtml(t.label) + "</span>"
    + '<span class="legend-pct">' + escapeHtml(String(t.value)) + "%</span></li>"
  ).join("");
  return '<section class="focus" aria-labelledby="focus-title"><div class="focus-card">'
    + '<h2 id="focus-title">Talk to me about</h2>'
    + '<div class="focus-body">'
    + '<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="' + escapeHtml(aria) + '">'
    + '<circle class="track" cx="50" cy="50" r="' + radius + '"></circle>'
    + slices
    + "</svg>"
    + '<ul class="legend">' + legend + "</ul>"
    + "</div></div></section>";
}

const script = [
  "(function () {",
  '  var ua = navigator.userAgent || "";',
  '  var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);',
  '  var device = ios ? "ios" : /Android/i.test(ua) ? "android" : "desktop";',
  '  var blocks = document.querySelectorAll("[data-platform]");',
  "  for (var i = 0; i < blocks.length; i++) {",
  '    blocks[i].hidden = blocks[i].getAttribute("data-platform") !== device;',
  "  }",
  "})();",
].join("\n");

function platform(device, label, hint, fallback) {
  const hidden = device === "desktop" ? "" : " hidden";
  fallbacks += '<p class="fallback" data-platform="' + device + '"' + hidden + ">" + fallback + "</p>";
  return '<div class="platform" data-platform="' + device + '"' + hidden + ">"
    + '<a class="save" href="' + FILE + '"' + (device === "desktop" ? ' download="' + FILE + '"' : "") + ">"
    + saveIcon + "<span>Save Contact</span></a>"
    + '<p class="device">' + label + "</p>"
    + '<p class="hint">' + hint + "</p></div>";
}

let fallbacks = "";
const appleLink = '<a href="' + FILE + '">Save on iPhone or iPad</a>';

const actions =
  platform("ios", "For iPhone &amp; iPad", "Your contact card will open. Tap Create New Contact to save it.",
    '<a href="' + FILE + '" download="' + FILE + '">Android or computer: download contact file</a>')
  + platform("android", "For Android", "Open the downloaded contact file, then tap Save in your Contacts app.",
    appleLink + '<a href="' + FILE + '" download="' + FILE + '">Save on computer</a>')
  + platform("desktop", "For computer", "Open the downloaded contact file in your contacts app to save it.",
    appleLink + '<a href="' + FILE + '" download="' + FILE + '">Save on Android</a>');

const css = `
*{box-sizing:border-box}
[hidden]{display:none!important}
:root{
  color-scheme:dark light;
  --bg:#070b14;
  --text:#f6f3ec;
  --muted:#c9d2e3;
  --glass:rgba(14,22,38,.52);
  --glass-strong:rgba(18,28,48,.62);
  --line:rgba(255,255,255,.16);
  --gold:#e8c15a;
  --gold-2:#f3d48a;
  --gold-ink:#1a1406;
  --glow:rgba(232,193,90,.38);
  --mail:#f6f3ec;
  --mark:#f3d48a;
  --icon:#f3d48a;
  --pill:rgba(255,255,255,.06);
  --focus:#f3d48a;
  --slice-1:#e8c15a;
  --slice-2:#6ec8c0;
  --slice-3:#8eb4f0;
  --slice-4:#e0a07a;
  --slice-5:#c9b6e8;
  --track:rgba(255,255,255,.1);
}
@media (prefers-color-scheme:light){
  :root{
    --bg:#e7eef7;
    --text:#101828;
    --muted:#344054;
    --glass:rgba(255,255,255,.58);
    --glass-strong:rgba(255,255,255,.74);
    --line:rgba(16,24,40,.12);
    --gold:#d4a017;
    --gold-2:#e8c15a;
    --gold-ink:#1a1406;
    --glow:rgba(196,146,18,.28);
    --mail:#101828;
    --mark:#6b4e08;
    --icon:#6b4e08;
    --pill:rgba(16,24,40,.05);
    --focus:#8a6408;
    --slice-1:#8a6408;
    --slice-2:#0f6b64;
    --slice-3:#2a4f96;
    --slice-4:#8a4324;
    --slice-5:#5a4580;
    --track:rgba(16,24,40,.1);
  }
}
html{min-height:100%;background:var(--bg);-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{
  margin:0;min-height:100vh;min-height:100svh;overflow-x:hidden;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased;
}
.sky{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.orb{position:absolute;border-radius:50%;filter:blur(40px);opacity:.85;will-change:transform}
.orb-a{width:58vw;height:58vw;left:-18vw;top:-16vw;background:radial-gradient(circle,#1d3d73 0%,transparent 68%)}
.orb-b{width:52vw;height:52vw;right:-16vw;top:18vh;background:radial-gradient(circle,#3a2a14 0%,transparent 70%)}
.orb-c{width:46vw;height:46vw;left:18vw;bottom:-18vw;background:radial-gradient(circle,#12324a 0%,transparent 70%)}
@media (prefers-color-scheme:light){
  .orb-a{background:radial-gradient(circle,#b9d0f0 0%,transparent 68%)}
  .orb-b{background:radial-gradient(circle,#f0d7a4 0%,transparent 70%)}
  .orb-c{background:radial-gradient(circle,#c9e4dc 0%,transparent 70%)}
}
.stage{
  position:relative;z-index:1;width:100%;max-width:440px;min-height:100vh;min-height:100svh;
  margin:0 auto;padding:calc(28px + env(safe-area-inset-top)) 20px calc(22px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;
}
.hero{display:flex;flex-direction:column;align-items:flex-start;padding-top:8px}
.avatar{
  width:132px;height:132px;border-radius:50%;position:relative;overflow:hidden;
  background:var(--glass);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(22px) saturate(150%);backdrop-filter:blur(22px) saturate(150%);
  box-shadow:0 0 0 1px rgba(243,212,138,.42),inset 0 1px 0 rgba(255,255,255,.2),0 16px 40px rgba(0,0,0,.32),0 0 28px rgba(232,193,90,.2);
}
.avatar img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
.mark{
  width:100%;height:100%;border-radius:50%;display:none;align-items:center;justify-content:center;
  font-size:36px;font-weight:650;letter-spacing:-.6px;color:var(--mark);
}
.avatar.no-photo img{display:none}
.avatar.no-photo .mark{display:flex}
h1{
  margin:22px 0 0;font-size:44px;line-height:.96;letter-spacing:-1.8px;font-weight:700;
  overflow-wrap:anywhere;
}
.role{margin:10px 0 0;color:var(--muted);font-size:16px;line-height:1.45}
.tap{margin:14px 0 0;color:var(--muted);font-size:14px;line-height:1.45;letter-spacing:.1px}
.dock{margin-top:auto;padding-top:28px}
.panel{
  padding:16px;border-radius:28px;background:var(--glass-strong);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 24px 60px rgba(0,0,0,.28);
}
.save{
  display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:64px;
  padding:14px 16px;border-radius:18px;background:linear-gradient(180deg,var(--gold-2),var(--gold));
  color:var(--gold-ink);text-decoration:none;font-size:18px;font-weight:700;letter-spacing:-.2px;
  box-shadow:0 0 0 1px rgba(255,236,180,.35),0 10px 28px var(--glow);
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  transition:transform .14s ease,filter .14s ease;
}
.save svg{flex:none}
.save:active{transform:scale(.975);filter:brightness(.97)}
.save:hover{filter:brightness(1.04)}
.mail{
  display:flex;align-items:center;gap:12px;margin-top:12px;min-height:56px;padding:12px 14px;
  border-radius:16px;border:1px solid var(--line);background:var(--pill);color:var(--mail);
  text-decoration:none;-webkit-tap-highlight-color:transparent;
}
.mail svg{flex:none;color:var(--icon)}
.mail-value{min-width:0;font-size:16px;line-height:1.35;font-weight:600;overflow-wrap:anywhere}
.device{margin:14px 2px 0;font-size:13px;line-height:1.4;font-weight:650;color:var(--text)}
.hint{margin:4px 2px 0;font-size:13px;line-height:1.45;color:var(--muted)}
.fallback{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}
.fallback a{
  display:inline-flex;align-items:center;min-height:36px;padding:7px 12px;border-radius:999px;
  border:1px solid var(--line);background:var(--pill);color:var(--muted);text-decoration:none;
  font-size:13px;font-weight:550;line-height:1.3;
}
a:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.focus{margin-top:16px}
.focus-card{
  padding:16px;border-radius:28px;background:var(--glass-strong);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 24px 60px rgba(0,0,0,.28);
}
.focus h2{margin:0 0 14px;font-size:15px;line-height:1.3;font-weight:650;letter-spacing:.01em;color:var(--muted)}
.focus-body{display:flex;flex-direction:column;align-items:center;gap:14px}
.donut{width:128px;height:128px;display:block;flex:none}
.track{fill:none;stroke:var(--track);stroke-width:11}
.ring{
  fill:none;stroke-width:11;stroke-linecap:butt;
  transform:rotate(-90deg);transform-origin:50px 50px;
  stroke-dasharray:var(--dash) var(--rest);stroke-dashoffset:var(--off);
}
.slice-1{--slice:var(--slice-1)}
.slice-2{--slice:var(--slice-2)}
.slice-3{--slice:var(--slice-3)}
.slice-4{--slice:var(--slice-4)}
.slice-5{--slice:var(--slice-5)}
.ring.slice-1,.ring.slice-2,.ring.slice-3,.ring.slice-4,.ring.slice-5{stroke:var(--slice)}
.legend{list-style:none;margin:0;padding:0;width:100%}
.legend li{
  display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:8px 10px;align-items:start;
  margin:0 0 9px;
}
.legend li:last-child{margin-bottom:0}
.swatch{width:10px;height:10px;border-radius:50%;margin-top:4px;background:var(--slice)}
.legend-label{min-width:0;font-size:13px;line-height:1.35;color:var(--text);overflow-wrap:anywhere}
.legend-pct{font-size:13px;line-height:1.35;font-weight:700;color:var(--text);font-variant-numeric:tabular-nums}
@media (max-width:359px){
  .stage{padding-left:14px;padding-right:14px}
  .avatar{width:122px;height:122px}
  .mark{font-size:32px}
  h1{font-size:34px;letter-spacing:-1.2px;margin-top:16px}
  .dock{padding-top:20px}
  .panel{padding:12px;border-radius:24px}
  .save{font-size:17px;min-height:60px}
  .mail-value{font-size:15px}
  .focus-card{padding:12px;border-radius:24px}
  .donut{width:120px;height:120px}
  .legend-label,.legend-pct{font-size:12.5px}
}
@media (prefers-reduced-motion:no-preference){
  .orb-a{animation:drift-a 22s ease-in-out infinite}
  .orb-b{animation:drift-b 26s ease-in-out infinite}
  .orb-c{animation:drift-c 24s ease-in-out infinite}
  .stage{animation:rise .52s ease-out both}
  .ring{animation:draw .78s ease-out both}
  .ring.slice-2{animation-delay:.07s}
  .ring.slice-3{animation-delay:.14s}
  .ring.slice-4{animation-delay:.21s}
  .ring.slice-5{animation-delay:.28s}
}
@media (prefers-reduced-motion:reduce){
  .save{transition:none}
  .save:active{transform:none}
  .orb,.stage,.ring{animation:none}
}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes drift-a{50%{transform:translate3d(6%,4%,0) scale(1.08)}}
@keyframes drift-b{50%{transform:translate3d(-5%,6%,0) scale(1.06)}}
@keyframes drift-c{50%{transform:translate3d(4%,-5%,0) scale(1.1)}}
@keyframes draw{from{stroke-dasharray:0 240}}
`.replace(/\n/g, "");

const HTML = "<!doctype html>" + '<html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="theme-color" content="#070b14" media="(prefers-color-scheme: dark)">'
  + '<meta name="theme-color" content="#e7eef7" media="(prefers-color-scheme: light)">'
  + '<meta name="color-scheme" content="dark light">'
  + '<meta name="robots" content="noindex">'
  + "<title>" + escapeHtml(fullName) + " — Contact</title>"
  + '<link rel="icon" href="data:,">'
  + (CONTACT.photo ? '<link rel="preload" as="image" href="' + escapeHtml(CONTACT.photo) + '">' : "")
  + "<style>" + css + "</style></head><body>"
  + '<div class="sky" aria-hidden="true"><span class="orb orb-a"></span><span class="orb orb-b"></span><span class="orb orb-c"></span></div>'
  + '<main class="stage">'
  + '<div class="hero">'
  + '<div class="avatar' + (CONTACT.photo ? "" : " no-photo") + '">'
  + (CONTACT.photo
    ? '<img src="' + escapeHtml(CONTACT.photo) + '" width="480" height="480" alt="' + escapeHtml(fullName) + '" onerror="this.parentNode.classList.add(\'no-photo\')">'
    : "")
  + '<div class="mark" aria-hidden="true">' + escapeHtml(initials) + "</div>"
  + "</div>"
  + "<h1>" + escapeHtml(fullName) + "</h1>"
  + (role ? '<p class="role">' + escapeHtml(role) + "</p>" : "")
  + '<p class="tap">Tap to save · works on iPhone and Android</p>'
  + "</div>"
  + '<div class="dock"><div class="panel">'
  + '<div class="actions">' + actions + "</div>"
  + details + fallbacks
  + "</div></div>"
  + topicsChart()
  + "</main><script>" + script + "</" + "script></body></html>\n";

writeFileSync(join(dir, FILE), VCARD);
writeFileSync(join(dir, "index.html"), HTML);
console.log("Wrote cards/" + FILE + " and cards/index.html");
