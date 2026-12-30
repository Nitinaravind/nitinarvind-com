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

const VCARD = ["BEGIN:VCARD", "VERSION:3.0", ...fields, "END:VCARD"].map(fold).join("\r\n") + "\r\n";

const initials = [CONTACT.firstName, CONTACT.lastName]
  .filter(Boolean)
  .map((s) => Array.from(s)[0])
  .join("")
  .toUpperCase();
const role = [CONTACT.title, CONTACT.company].filter(Boolean).join(" · ");
const mail = "mailto:" + CONTACT.email.split("@").map(encodeURIComponent).join("@");

function detail(label, href, value) {
  return '<a class="detail" href="' + escapeHtml(href) + '"><span><span class="label">' + label
    + '</span><span class="value">' + escapeHtml(value)
    + '</span></span><span class="arrow" aria-hidden="true">↗</span></a>';
}

const details = detail("Email", mail, CONTACT.email)
  + (CONTACT.phone ? detail("Phone", "tel:" + CONTACT.phone.replace(/[^+0-9]/g, ""), CONTACT.phone) : "")
  + (website ? detail("Website", website, website.replace(/^https?:\/\//i, "")) : "");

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
    + '<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5A5.5 5.5 0 0 1 8 13h2a5.5 5.5 0 0 1 5.5 5.5V20M19 8v8M15 12h8"/></svg>'
    + "<span>Save Contact</span></a>"
    + '<p class="device">' + label + "</p>"
    + '<p class="hint">' + hint + "</p></div>";
}

let fallbacks = "";
const appleLink = '<a href="' + FILE + '">Save on iPhone or iPad</a>';
const sep = '<span class="sep" aria-hidden="true">·</span>';

const actions =
  platform("ios", "For iPhone &amp; iPad", "Your contact card will open. Tap Create New Contact to save it.",
    '<a href="' + FILE + '" download="' + FILE + '">Android or computer: download contact file</a>')
  + platform("android", "For Android", "Open the downloaded contact file, then tap Save in your Contacts app.",
    appleLink + sep + '<a href="' + FILE + '" download="' + FILE + '">Save on computer</a>')
  + platform("desktop", "For computer", "Open the downloaded contact file in your contacts app to save it.",
    appleLink + sep + '<a href="' + FILE + '" download="' + FILE + '">Save on Android</a>');

const HTML = "<!doctype html>" + '<html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="theme-color" content="#e8edf6">'
  + '<meta name="color-scheme" content="light">'
  + '<meta name="robots" content="noindex">'
  + "<title>" + escapeHtml(fullName) + " — Contact</title>"
  + '<link rel="icon" href="data:,">'
  + "<style>"
  + "*{box-sizing:border-box}[hidden]{display:none!important}"
  + "html{min-height:100%;background:#e8edf6;-webkit-text-size-adjust:100%;text-size-adjust:100%}"
  + "body{margin:0;min-height:100vh;min-height:100svh;display:flex;align-items:center;justify-content:center;"
  + "padding:calc(28px + env(safe-area-inset-top)) 18px calc(28px + env(safe-area-inset-bottom));"
  + 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#101828;'
  + "background:radial-gradient(ellipse at 8% 12%,#bfd7f5 0,transparent 52%),radial-gradient(ellipse at 96% 35%,#e5d4ed 0,transparent 48%),radial-gradient(ellipse at 40% 98%,#c5e6df 0,transparent 55%),#e8edf6;"
  + "-webkit-font-smoothing:antialiased}"
  + "main{width:100%;max-width:420px;padding:42px 28px 20px;border:1px solid rgba(255,255,255,.9);border-radius:32px;"
  + "background:rgba(255,255,255,.68);-webkit-backdrop-filter:blur(24px) saturate(150%);backdrop-filter:blur(24px) saturate(150%);"
  + "box-shadow:0 24px 70px rgba(30,48,80,.13),0 2px 6px rgba(30,48,80,.04),inset 0 1px 0 rgba(255,255,255,.8);text-align:center}"
  + ".avatar{width:88px;height:88px;margin:0 auto 24px;border-radius:28px;display:flex;align-items:center;justify-content:center;"
  + "background:linear-gradient(145deg,#2b3d60,#111c33);color:#fff;font-size:30px;font-weight:550;letter-spacing:-.5px;"
  + "box-shadow:0 12px 24px rgba(17,28,51,.19),inset 0 1px 0 rgba(255,255,255,.2)}"
  + "h1{margin:0;font-size:36px;line-height:1.12;letter-spacing:-1.2px;font-weight:700;overflow-wrap:anywhere}"
  + ".role{margin:10px 0 0;color:#344054;font-size:16px;line-height:1.5;overflow-wrap:anywhere}"
  + ".actions{margin-top:34px}"
  + ".save{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:64px;padding:14px 16px;"
  + "border-radius:18px;background:#14213d;color:#fff;text-decoration:none;font-size:18px;font-weight:650;letter-spacing:-.2px;"
  + "box-shadow:0 8px 18px rgba(20,33,61,.18);touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .12s ease,background .12s ease}"
  + ".save svg{flex:none}.save:active{transform:scale(.98)}.save:hover{background:#23365c}"
  + ".device{margin:17px 0 4px;font-size:14px;line-height:1.4;font-weight:650;color:#101828}"
  + ".hint{margin:0 auto;max-width:290px;font-size:14px;line-height:1.5;color:#344054}"
  + ".details{margin-top:26px;display:grid;gap:10px;text-align:left}"
  + ".detail{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:76px;padding:14px 16px;"
  + "border:1px solid rgba(255,255,255,.95);border-radius:18px;background:rgba(255,255,255,.62);color:#101828;text-decoration:none;"
  + "box-shadow:0 1px 3px rgba(30,48,80,.06);-webkit-tap-highlight-color:transparent}"
  + ".detail:hover{background:rgba(255,255,255,.9)}.detail>span:first-child{min-width:0;flex:1}"
  + ".label{display:block;font-size:12px;line-height:1.4;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:#344054;margin-bottom:3px}"
  + ".value{display:block;font-size:16px;line-height:1.4;font-weight:550;overflow-wrap:anywhere;text-decoration:underline;text-decoration-color:rgba(16,24,40,.3);text-underline-offset:3px}"
  + ".arrow{font-size:21px;line-height:1;color:#23365c;flex:none}"
  + ".fallback{margin:18px 0 0;font-size:13px;line-height:1.5;color:#344054}"
  + ".fallback a{display:inline-block;padding:12px 2px;color:#23365c;text-underline-offset:3px;font-weight:550}"
  + ".sep{display:none}"
  + "a:focus-visible{outline:3px solid #1d4ed8;outline-offset:3px}"
  + "@media(max-width:359px){body{padding-left:12px;padding-right:12px}main{padding:32px 16px 14px;border-radius:26px}"
  + ".avatar{width:76px;height:76px;border-radius:24px;margin-bottom:20px}h1{font-size:30px;letter-spacing:-.8px}"
  + ".actions{margin-top:28px}.detail{padding:14px 12px;gap:6px}.value{font-size:15px}.save{font-size:17px}}"
  + "@media(prefers-reduced-motion:reduce){.save{transition:none}.save:active{transform:none}}"
  + ".sep{display:inline;margin:0 8px}@media(max-width:359px){.fallback .sep{display:none}.fallback a{display:block;padding:7px 2px}}"
  + "</style></head><body><main>"
  + '<div class="avatar" aria-hidden="true">' + escapeHtml(initials) + "</div>"
  + "<h1>" + escapeHtml(fullName) + "</h1>"
  + (role ? '<p class="role">' + escapeHtml(role) + "</p>" : "")
  + '<div class="actions">' + actions + "</div>"
  + '<div class="details">' + details + "</div>" + fallbacks
  + "</main><script>" + script + "</" + "script></body></html>\n";

writeFileSync(join(dir, FILE), VCARD);
writeFileSync(join(dir, "index.html"), HTML);
console.log("Wrote cards/" + FILE + " and cards/index.html");
