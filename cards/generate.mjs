#!/usr/bin/env node
// Rebuild each card page and vCard from cards/contact.json.
// Edit one card block, then run: node cards/generate.mjs

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "./vendor/qrcode.mjs";

const dir = dirname(fileURLToPath(import.meta.url));
const DATA = JSON.parse(readFileSync(join(dir, "contact.json"), "utf8"));
const CARDS = Array.isArray(DATA.cards) ? DATA.cards : [];

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const escapeVcard = (s) => String(s)
  .replace(/\\/g, "\\\\")
  .replace(/\r\n|\r|\n/g, "\\n")
  .replace(/;/g, "\\;")
  .replace(/,/g, "\\,");

function assetHref(folder, file) {
  if (!file) return "";
  return folder ? "../" + file : file;
}

function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const modules = qr.getModuleCount();
  const quiet = 4;
  const size = modules + quiet * 2;
  let path = "";
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) {
        path += "M" + (col + quiet) + " " + (row + quiet) + "h1v1h-1z";
      }
    }
  }
  return '<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size
    + '" width="240" height="240" shape-rendering="crispEdges" role="img" aria-label="QR code for this card">'
    + '<rect width="' + size + '" height="' + size + '" fill="#ffffff"/>'
    + '<path fill="#000000" d="' + path + '"/></svg>';
}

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

function buildCard(CONTACT) {
const FILE = CONTACT.vcf;
const folder = CONTACT.folder || "";
const outDir = folder ? join(dir, folder) : dir;
const photoHref = assetHref(folder, CONTACT.photo);
const fullName = [CONTACT.firstName, CONTACT.lastName].filter(Boolean).join(" ");

const fields = [
  "N:" + [CONTACT.lastName, CONTACT.firstName, "", "", ""].map(escapeVcard).join(";"),
  "FN:" + escapeVcard(fullName),
];
if (CONTACT.company) {
  const org = [CONTACT.company, CONTACT.department].filter(Boolean).map(escapeVcard).join(";");
  fields.push("ORG:" + org);
}
if (CONTACT.title) fields.push("TITLE:" + escapeVcard(CONTACT.title));
if (CONTACT.email) fields.push("EMAIL;TYPE=INTERNET,WORK:" + escapeVcard(CONTACT.email));
if (CONTACT.phone) fields.push("TEL;TYPE=CELL:" + escapeVcard(CONTACT.phone));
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
const phoneHref = CONTACT.phone ? "tel:" + CONTACT.phone.replace(/[^+0-9]/g, "") : "";
const phoneDisplay = CONTACT.phoneDisplay || CONTACT.phone || "";
const linkedin = CONTACT.linkedin && /^https?:\/\//i.test(CONTACT.linkedin)
  ? CONTACT.linkedin.replace(/[\r\n]/g, "")
  : "";

const appleIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16.37 12.63c.03 2.86 2.5 3.81 2.53 3.82-.02.07-.4 1.36-1.31 2.7-.79 1.16-1.61 2.31-2.9 2.34-1.27.02-1.68-.75-3.13-.75s-1.9.73-3.1.78c-1.25.05-2.2-1.25-3-2.4-1.63-2.36-2.88-6.67-1.2-9.58.83-1.44 2.32-2.36 3.93-2.38 1.23-.02 2.39.83 3.13.83s2.15-1.02 3.62-.87c.62.03 2.35.25 3.46 1.88-.09.05-2.07 1.21-2.03 3.63zM14.7 6.2c.66-.8 1.11-1.91.99-3.02-.95.04-2.11.63-2.79 1.43-.61.71-1.15 1.85-1 2.94 1.06.08 2.14-.54 2.8-1.35z"/></svg>';
const androidIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M17.52 9.48 18.9 7.1a.45.45 0 1 0-.78-.45l-1.42 2.46A7.3 7.3 0 0 0 12 8.1c-1.5 0-2.9.4-4.08 1.1L6.5 6.65a.45.45 0 1 0-.78.45l1.38 2.38A6.55 6.55 0 0 0 5.1 14.4v.7c0 .72.58 1.3 1.3 1.3h.7v3.15c0 .8.65 1.45 1.45 1.45s1.45-.65 1.45-1.45V16.4h4v3.15c0 .8.65 1.45 1.45 1.45s1.45-.65 1.45-1.45V16.4h.7c.72 0 1.3-.58 1.3-1.3v-.7c0-2.05-.9-3.88-2.38-5.02zM9.35 12.55a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7zm5.3 0a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7z"/></svg>';
const phoneIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 3.8h2.7l1.2 3.2-1.8 1.1a11.6 11.6 0 0 0 5.6 5.6l1.1-1.8 3.2 1.2v2.7a1.8 1.8 0 0 1-1.9 1.8A14.8 14.8 0 0 1 5.4 5.7a1.8 1.8 0 0 1 1.8-1.9z"/></svg>';
const mailIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>';
const linkIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.1.1l1.8-1.8a5 5 0 0 0-7.1-7.1L10.5 5.5"/><path d="M14 11a5 5 0 0 0-7.1-.1L5.1 12.7a5 5 0 0 0 7.1 7.1L13.5 18.5"/></svg>';
const personIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 19.2v-.8A4.7 4.7 0 0 1 10.2 13.7h3.6a4.7 4.7 0 0 1 4.7 4.7v.8"/></svg>';
const orgIcon = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M6 19V8l6-3.5L18 8v11"/><path d="M10 19v-4h4v4"/></svg>';
const scanIcon = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8"/><path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><rect x="8" y="8" width="3.2" height="3.2"/><rect x="12.8" y="8" width="3.2" height="3.2"/><rect x="8" y="12.8" width="3.2" height="3.2"/><path d="M13 13h3v3"/></svg>';
const shareIcon = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="19" r="2.4"/><path d="m8.2 10.8 7.6-4.4"/><path d="m8.2 13.2 7.6 4.4"/></svg>';
const closeIcon = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6 6 18"/></svg>';

function detail(href, value, icon) {
  return '<a class="mail" href="' + escapeHtml(href) + '">' + icon
    + '<span class="mail-value">' + escapeHtml(value) + "</span></a>";
}

function infoRow(value, icon) {
  return '<div class="mail">' + icon
    + '<span class="mail-value">' + escapeHtml(value) + "</span></div>";
}

function companyLabel(name) {
  // Keep a short legal suffix with the word before it when the row wraps.
  return String(name).replace(/ (\S{1,4})$/, "\u00A0$1");
}

function companyRow(company, department) {
  const sub = department
    ? '<span class="mail-sub">' + escapeHtml(companyLabel(department)) + "</span>"
    : "";
  return '<div class="mail">' + orgIcon
    + '<span class="mail-copy"><span class="mail-value">' + escapeHtml(companyLabel(company)) + "</span>"
    + sub + "</span></div>";
}

const mailHref = CONTACT.email ? "mailto:" + CONTACT.email.split("@").map(encodeURIComponent).join("@") : "";
const phoneRow = phoneHref
  ? '<a class="phone" href="' + escapeHtml(phoneHref) + '">' + phoneIcon
    + "<span>" + escapeHtml(phoneDisplay) + "</span></a>"
  : "";
const cardUrl = "https://www.nitinarvind.com/cards/" + (folder ? folder + "/" : "");
const shareText = CONTACT.shareText || fullName;
const toolRow = '<div class="tools">'
  + '<button type="button" class="tool" data-scan>' + scanIcon + "<span>Scan</span></button>"
  + '<button type="button" class="tool" data-share data-url="' + escapeHtml(cardUrl) + '" data-text="' + escapeHtml(shareText) + '">'
  + shareIcon + "<span>Share</span></button>"
  + "</div>";
const scanSheet = '<div class="scan" id="scan" hidden>'
  + '<div class="scan-backdrop" data-scan-close></div>'
  + '<div class="scan-sheet" role="dialog" aria-modal="true" aria-labelledby="scan-name">'
  + '<button type="button" class="scan-close" data-scan-close aria-label="Close">' + closeIcon + "</button>"
  + qrSvg(cardUrl)
  + '<p class="scan-name" id="scan-name">' + escapeHtml(fullName) + "</p>"
  + "</div></div>"
  + '<div class="toast" id="toast" role="status" aria-live="polite" hidden>Link copied</div>';
const moreRows = (CONTACT.title ? infoRow(CONTACT.title, personIcon) : "")
  + (CONTACT.company ? companyRow(CONTACT.company, CONTACT.department) : "")
  + (mailHref ? detail(mailHref, CONTACT.email, mailIcon) : "")
  + (website ? detail(website, website.replace(/^https?:\/\//i, ""), linkIcon) : "")
  + (linkedin ? detail(linkedin, "LinkedIn", linkIcon) : "");
const moreBlock = moreRows
  ? '<details class="more"><summary>See more</summary><div class="more-panel">' + moreRows + "</div></details>"
  : "";
const logo = CONTACT.logo && CONTACT.logo.src && CONTACT.logo.link
  && /^https?:\/\//i.test(CONTACT.logo.link)
  ? CONTACT.logo
  : null;
const logoWidth = logo ? Math.max(1, Math.round(Number(logo.width) || 0)) : 0;
const logoHeight = logo ? Math.max(1, Math.round(Number(logo.height) || 0)) : 0;
const logoPanel = logo && (logo.panel === "glass" || logo.panel === "banner") ? logo.panel : "banner";
const logoBlock = logo && logoWidth && logoHeight
  ? '<div class="logo-wrap"><a class="logo logo-' + logoPanel + '" href="' + escapeHtml(logo.link) + '">'
    + '<img src="' + escapeHtml(logo.src) + '" alt="' + escapeHtml(logo.alt || "") + '" width="' + logoWidth
    + '" height="' + logoHeight + '" loading="lazy" decoding="async"></a></div>'
  : "";

const topics = CONTACT.showTopics && Array.isArray(CONTACT.topics)
  ? CONTACT.topics.filter((t) => t && t.label && Number(t.value) > 0)
  : [];

function topicsChart() {
  if (!topics.length) return "";
  const total = topics.reduce((sum, t) => sum + Number(t.value), 0);
  const cx = 120;
  const cy = 88;
  const rx = 86;
  const ry = 70;
  const depth = 18;
  const fmt = (n) => n.toFixed(2);
  const pt = (deg, yOff = 0, scale = 1) => {
    const a = (deg * Math.PI) / 180;
    return [cx + rx * scale * Math.sin(a), cy + yOff - ry * scale * Math.cos(a)];
  };
  const outerWall = (a0, a1, sliceClass) => {
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    const [bx1, by1] = pt(a1, depth);
    const [bx0, by0] = pt(a0, depth);
    const sweep = ((a1 - a0) % 360 + 360) % 360;
    const large = sweep > 180 ? 1 : 0;
    return '<path class="pie3d-side ' + sliceClass + '" d="M' + fmt(x0) + " " + fmt(y0)
      + " A" + rx + " " + ry + " 0 " + large + " 1 " + fmt(x1) + " " + fmt(y1)
      + " L" + fmt(bx1) + " " + fmt(by1)
      + " A" + rx + " " + ry + " 0 " + large + " 0 " + fmt(bx0) + " " + fmt(by0)
      + ' Z"></path>';
  };
  const topSlice = (a0, a1, sliceClass) => {
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    const large = (a1 - a0) > 180 ? 1 : 0;
    return '<path class="pie3d-top ' + sliceClass + '" d="M' + fmt(cx) + " " + fmt(cy)
      + " L" + fmt(x0) + " " + fmt(y0)
      + " A" + rx + " " + ry + " 0 " + large + " 1 " + fmt(x1) + " " + fmt(y1)
      + ' Z"></path>';
  };
  const labelScale = (value) => (value <= 5 ? 0.78 : value <= 10 ? 0.7 : value <= 25 ? 0.56 : 0.55);
  const labelSize = (value) => (value <= 5 ? 9 : value <= 10 ? 10 : value <= 25 ? 12 : 13);

  let angle = 0;
  const slices = topics.map((topic, i) => {
    const sweep = (Number(topic.value) / total) * 360;
    const slice = {
      i,
      value: Number(topic.value),
      start: angle,
      end: angle + sweep,
      mid: angle + sweep / 2,
    };
    angle += sweep;
    return slice;
  });
  const walls = slices.map((slice) => ({
    y: pt(slice.mid, depth)[1],
    html: outerWall(slice.start, slice.end, "slice-" + (slice.i + 1)),
  })).sort((a, b) => a.y - b.y);
  const labels = slices.map((slice) => {
    const [x, y] = pt(slice.mid, 0, labelScale(slice.value));
    return '<text class="pie3d-label" x="' + fmt(x) + '" y="' + fmt(y)
      + '" text-anchor="middle" dominant-baseline="middle" font-size="' + labelSize(slice.value) + '">'
      + escapeHtml(String(slice.value)) + "%</text>";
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
    + '<svg class="pie3d" viewBox="0 0 240 214" role="img" aria-label="' + escapeHtml(aria) + '">'
    + "<defs>"
    + '<radialGradient id="pie3d-gloss" cx="36%" cy="30%" r="64%">'
    + '<stop offset="0%" stop-color="#fff" stop-opacity=".28"/>'
    + '<stop offset="46%" stop-color="#fff" stop-opacity=".06"/>'
    + '<stop offset="100%" stop-color="#fff" stop-opacity="0"/>'
    + "</radialGradient>"
    + '<filter id="pie3d-shadow" x="-30%" y="-40%" width="160%" height="190%">'
    + '<feGaussianBlur stdDeviation="4.2"/>'
    + "</filter>"
    + '<clipPath id="pie3d-top"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/></clipPath>'
    + "</defs>"
    + '<ellipse class="pie3d-shadow" cx="' + cx + '" cy="' + (cy + depth + 12) + '" rx="' + (rx + 1) + '" ry="13" filter="url(#pie3d-shadow)"></ellipse>'
    + '<ellipse class="pie3d-base" cx="' + cx + '" cy="' + (cy + depth) + '" rx="' + rx + '" ry="' + ry + '"></ellipse>'
    + walls.map((w) => w.html).join("")
    + slices.map((slice) => topSlice(slice.start, slice.end, "slice-" + (slice.i + 1))).join("")
    + '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#pie3d-gloss)" clip-path="url(#pie3d-top)" pointer-events="none"></ellipse>'
    + labels
    + "</svg>"
    + '<ul class="legend">' + legend + "</ul>"
    + "</div></div></section>";
}

const script = [
  "(function () {",
  '  var ua = navigator.userAgent || "";',
  '  var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);',
  '  var device = ios ? "ios" : /Android/i.test(ua) ? "android" : "";',
  "  if (device) {",
  '    var button = document.querySelector(\'.save[data-platform="\' + device + \'"]\');',
  '    if (button) button.classList.add("is-current");',
  "  }",
  '  var scanBtn = document.querySelector("[data-scan]");',
  '  var shareBtn = document.querySelector("[data-share]");',
  '  var sheet = document.getElementById("scan");',
  '  var toast = document.getElementById("toast");',
  "  var lastFocus = null;",
  "  var toastTimer = 0;",
  "  function scanFocusables() {",
  '    return sheet ? sheet.querySelectorAll("button") : [];',
  "  }",
  "  function openScan() {",
  "    if (!sheet) return;",
  "    lastFocus = document.activeElement;",
  "    sheet.hidden = false;",
  '    var closeBtn = sheet.querySelector(".scan-close");',
  "    if (closeBtn) closeBtn.focus();",
  "  }",
  "  function closeScan() {",
  "    if (!sheet || sheet.hidden) return;",
  "    sheet.hidden = true;",
  "    if (lastFocus && lastFocus.focus) lastFocus.focus();",
  "  }",
  "  if (scanBtn && sheet) {",
  '    scanBtn.addEventListener("click", openScan);',
  '    sheet.addEventListener("click", function (event) {',
  '      if (event.target.closest("[data-scan-close]")) closeScan();',
  "    });",
  '    document.addEventListener("keydown", function (event) {',
  "      if (!sheet || sheet.hidden) return;",
  '      if (event.key === "Escape") {',
  "        event.preventDefault();",
  "        closeScan();",
  "        return;",
  "      }",
  '      if (event.key !== "Tab") return;',
  "      var items = scanFocusables();",
  "      if (!items.length) return;",
  "      var first = items[0];",
  "      var last = items[items.length - 1];",
  "      if (event.shiftKey && document.activeElement === first) {",
  "        event.preventDefault();",
  "        last.focus();",
  "      } else if (!event.shiftKey && document.activeElement === last) {",
  "        event.preventDefault();",
  "        first.focus();",
  "      }",
  "    });",
  "  }",
  "  function showToast() {",
  "    if (!toast) return;",
  "    toast.hidden = false;",
  "    clearTimeout(toastTimer);",
  "    toastTimer = setTimeout(function () { toast.hidden = true; }, 1800);",
  "  }",
  "  function copyUrl(url) {",
  "    if (navigator.clipboard && navigator.clipboard.writeText) {",
  "      return navigator.clipboard.writeText(url).then(showToast).catch(function () {",
  "        fallbackCopy(url);",
  "      });",
  "    }",
  "    fallbackCopy(url);",
  "    return Promise.resolve();",
  "  }",
  "  function fallbackCopy(url) {",
  '    var input = document.createElement("textarea");',
  "    input.value = url;",
  '    input.setAttribute("readonly", "");',
  '    input.style.position = "fixed";',
  '    input.style.left = "-9999px";',
  "    document.body.appendChild(input);",
  "    input.select();",
  '    try { document.execCommand("copy"); showToast(); } catch (e) {}',
  "    document.body.removeChild(input);",
  "  }",
  "  if (shareBtn) {",
  '    shareBtn.addEventListener("click", function () {',
  '      var url = shareBtn.getAttribute("data-url");',
  '      var text = shareBtn.getAttribute("data-text") || "";',
  "      if (navigator.share) {",
  '        navigator.share({ title: "Nitin Arvind", text: text, url: url }).catch(function (err) {',
  '          if (err && err.name === "AbortError") return;',
  "          copyUrl(url);",
  "        });",
  "      } else {",
  "        copyUrl(url);",
  "      }",
  "    });",
  "  }",
  "})();",
].join("\n");

const actions =
  '<h2 class="save-title" id="save-title">Save contact</h2>'
  + '<div class="saves" role="group" aria-labelledby="save-title">'
  + '<a class="save" data-platform="ios" href="' + FILE + '">' + appleIcon + "<span>iPhone</span></a>"
  + '<a class="save" data-platform="android" href="' + FILE + '">' + androidIcon + "<span>Android</span></a>"
  + "</div>"
  + '<p class="computer"><a href="' + FILE + '" download="' + FILE + '">On a computer? Download contact</a></p>';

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
  --side-1:#8d6a1c;
  --side-2:#2a726c;
  --side-3:#35568f;
  --side-4:#7d4630;
  --side-5:#5e4d86;
  --pie-ink:#1a1406;
  --pie-base:#1a1408;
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
    --side-1:#5c4306;
    --side-2:#0a4a46;
    --side-3:#1c376c;
    --side-4:#5c2c18;
    --side-5:#3d2f5c;
    --pie-ink:#f6f3ec;
    --pie-base:#3a2c12;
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
  margin:0 auto;padding:calc(10px + env(safe-area-inset-top)) 14px calc(10px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;
}
.hero{
  display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:22px;
  background:var(--glass-strong);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 16px 40px rgba(0,0,0,.24);
}
.avatar{
  width:92px;height:92px;flex:none;border-radius:50%;position:relative;overflow:hidden;
  background:var(--glass);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(22px) saturate(150%);backdrop-filter:blur(22px) saturate(150%);
  box-shadow:0 0 0 1px rgba(243,212,138,.42),inset 0 1px 0 rgba(255,255,255,.2),0 10px 24px rgba(0,0,0,.28),0 0 18px rgba(232,193,90,.2);
}
.identity{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:0}
.avatar img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
.mark{
  width:100%;height:100%;border-radius:50%;display:none;align-items:center;justify-content:center;
  font-size:28px;font-weight:650;letter-spacing:-.6px;color:var(--mark);
}
.avatar.no-photo img{display:none}
.avatar.no-photo .mark{display:flex}
h1{
  margin:0;font-size:20px;line-height:1.1;letter-spacing:-.2px;font-weight:650;
  overflow-wrap:anywhere;
}
.phone{
  display:inline-flex;align-items:center;gap:8px;min-height:0;margin:3px 0 0;padding:0;
  color:var(--mail);text-decoration:none;font-size:16px;line-height:1.15;font-weight:650;
  -webkit-tap-highlight-color:transparent;
}
.phone svg{flex:none;color:var(--icon)}
.tools{display:flex;gap:8px;margin-top:10px}
.tool{
  width:52px;min-height:52px;padding:6px 4px 5px;border-radius:12px;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  border:1px solid rgba(243,212,138,.42);background:var(--pill);color:var(--gold-2);
  font:inherit;font-size:10px;line-height:1;font-weight:650;letter-spacing:.01em;
  cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
}
.tool svg{flex:none}
.tool:active{transform:scale(.97)}
.scan{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:20px}
.scan[hidden]{display:none!important}
.scan-backdrop{position:absolute;inset:0;background:rgba(4,8,16,.62)}
.scan-sheet{
  position:relative;z-index:1;width:min(100%,320px);padding:18px 16px 16px;border-radius:24px;
  background:#fff;color:#101828;text-align:center;
  box-shadow:0 24px 60px rgba(0,0,0,.35);
}
.scan-close{
  position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;border-radius:50%;
  display:flex;align-items:center;justify-content:center;background:rgba(16,24,40,.06);color:#101828;cursor:pointer;
}
.qr{display:block;width:240px;height:240px;margin:8px auto 0;background:#fff}
.scan-name{margin:12px 0 0;font-size:16px;line-height:1.3;font-weight:650}
.toast{
  position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));z-index:30;
  transform:translateX(-50%);padding:8px 12px;border-radius:999px;
  background:rgba(16,24,40,.88);color:#f6f3ec;font-size:13px;line-height:1.2;font-weight:650;
}
.toast[hidden]{display:none!important}
.dock{margin-top:8px}
.more{margin-top:8px}
.logo-wrap{margin-top:12px}
.logo{
  display:flex;justify-content:center;align-items:center;width:100%;line-height:0;
  opacity:.9;overflow:hidden;border:1px solid var(--line);border-radius:22px;
}
.logo img{display:block;max-width:100%;height:auto;object-fit:contain}
.logo-banner img{width:100%;height:auto;aspect-ratio:480/144;object-fit:contain}
.logo-glass{
  padding:16px 14px;background:var(--glass-strong);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 16px 40px rgba(0,0,0,.24);
}
.logo-glass img{width:100px;height:auto;aspect-ratio:192/188;object-fit:contain}
.more summary{
  list-style:none;cursor:pointer;min-height:44px;padding:10px 14px;border-radius:16px;
  border:1px solid var(--line);background:var(--pill);color:var(--muted);
  font-size:15px;font-weight:650;display:flex;align-items:center;justify-content:space-between;
}
.more summary::-webkit-details-marker{display:none}
.more summary::after{content:"";width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-top:-4px}
.more[open] summary::after{transform:rotate(225deg);margin-top:4px}
.more-panel{overflow:hidden}
.more .mail{margin-top:8px}
@media (prefers-reduced-motion:no-preference){
  .more-panel{animation:more-open .28s ease}
}
@keyframes more-open{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.panel{
  padding:10px 12px 8px;border-radius:22px;background:var(--glass-strong);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 16px 40px rgba(0,0,0,.24);
}
.save-title{margin:0 0 8px;font-size:14px;line-height:1.3;font-weight:650;letter-spacing:.01em;color:var(--muted)}
.saves{display:flex;gap:8px}
.save{
  display:flex;align-items:center;justify-content:center;gap:8px;flex:1 1 0;min-width:0;min-height:48px;
  padding:10px 8px;border-radius:16px;background:linear-gradient(180deg,var(--gold-2),var(--gold));
  color:var(--gold-ink);text-decoration:none;font-size:16px;font-weight:700;letter-spacing:-.2px;
  box-shadow:0 0 0 1px rgba(255,236,180,.35),0 8px 20px var(--glow);
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  transition:transform .14s ease,filter .14s ease,box-shadow .14s ease;
}
.save svg{flex:none}
.save:active{transform:scale(.975);filter:brightness(.97)}
.save:hover{filter:brightness(1.04)}
.save.is-current{
  box-shadow:0 0 0 2px rgba(255,244,210,.9),0 0 0 6px rgba(232,193,90,.28),0 12px 32px var(--glow);
}
.computer{margin:6px 0 0;text-align:center}
.computer a{color:var(--muted);font-size:12.5px;line-height:1.3;text-decoration:underline;text-underline-offset:3px}
.mail{
  display:flex;align-items:center;gap:12px;margin-top:12px;min-height:56px;padding:12px 14px;
  border-radius:16px;border:1px solid var(--line);background:var(--pill);color:var(--mail);
  text-decoration:none;-webkit-tap-highlight-color:transparent;
}
.mail svg{flex:none;color:var(--icon)}
.mail-copy{min-width:0;display:flex;flex-direction:column;gap:2px}
.mail-value{min-width:0;font-size:16px;line-height:1.35;font-weight:600;overflow-wrap:anywhere}
.mail-sub{min-width:0;font-size:13px;line-height:1.3;font-weight:550;color:var(--muted);overflow-wrap:anywhere}
a:focus-visible,button:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.focus{margin-top:8px}
.focus-card{
  padding:10px 12px 8px;border-radius:22px;background:var(--glass-strong);border:1px solid var(--line);
  -webkit-backdrop-filter:blur(26px) saturate(160%);backdrop-filter:blur(26px) saturate(160%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 16px 40px rgba(0,0,0,.24);
}
.focus h2{margin:0 0 6px;font-size:14px;line-height:1.3;font-weight:650;letter-spacing:.01em;color:var(--muted)}
.focus-body{display:flex;flex-direction:column;align-items:center;gap:6px}
.pie3d{width:min(100%,148px);height:auto;display:block;overflow:visible}
.pie3d-shadow{fill:#000;opacity:.46}
.pie3d-base{fill:var(--pie-base)}
.pie3d-label{
  fill:var(--pie-ink);font-weight:750;pointer-events:none;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
}
.slice-1{--slice:var(--slice-1);--side:var(--side-1)}
.slice-2{--slice:var(--slice-2);--side:var(--side-2)}
.slice-3{--slice:var(--slice-3);--side:var(--side-3)}
.slice-4{--slice:var(--slice-4);--side:var(--side-4)}
.slice-5{--slice:var(--slice-5);--side:var(--side-5)}
.pie3d-top.slice-1,.pie3d-top.slice-2,.pie3d-top.slice-3,.pie3d-top.slice-4,.pie3d-top.slice-5{fill:var(--slice)}
.pie3d-side.slice-1,.pie3d-side.slice-2,.pie3d-side.slice-3,.pie3d-side.slice-4,.pie3d-side.slice-5{fill:var(--side)}
.legend{list-style:none;margin:0;padding:0;width:100%}
.legend li{
  display:grid;grid-template-columns:7px minmax(0,1fr) auto;gap:2px 7px;align-items:start;
  margin:0 0 2px;
}
.legend li:last-child{margin-bottom:0}
.swatch{width:7px;height:7px;border-radius:50%;margin-top:4px;background:var(--slice)}
.legend-label{min-width:0;font-size:12px;line-height:1.25;color:var(--text);overflow-wrap:anywhere}
.legend-pct{font-size:12px;line-height:1.25;font-weight:700;color:var(--text);font-variant-numeric:tabular-nums}
@media (max-width:359px){
  .stage{padding-left:12px;padding-right:12px}
  .avatar{width:88px;height:88px}
  .mark{font-size:26px}
  h1{font-size:18px}
  .phone{font-size:15px}
  .tool{width:48px;min-height:48px}
  .qr{width:min(240px,calc(100vw - 72px));height:auto}
  .save{font-size:15px;padding:10px 6px}
  .mail-value{font-size:15px}
  .mail-sub{font-size:12.5px}
  .pie3d{width:min(100%,136px)}
  .pie3d-label{font-weight:800}
}
@media (prefers-reduced-motion:no-preference){
  .orb-a{animation:drift-a 22s ease-in-out infinite}
  .orb-b{animation:drift-b 26s ease-in-out infinite}
  .orb-c{animation:drift-c 24s ease-in-out infinite}
  .stage{animation:rise .52s ease-out both}
  .pie3d{animation:pie3d-fade .55s ease-out both}
}
@media (prefers-reduced-motion:reduce){
  .save{transition:none}
  .save:active{transform:none}
  .orb,.stage,.pie3d{animation:none}
}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes drift-a{50%{transform:translate3d(6%,4%,0) scale(1.08)}}
@keyframes drift-b{50%{transform:translate3d(-5%,6%,0) scale(1.06)}}
@keyframes drift-c{50%{transform:translate3d(4%,-5%,0) scale(1.1)}}
@keyframes pie3d-fade{from{opacity:0}to{opacity:1}}
`.replace(/\n/g, "");

const HTML = "<!doctype html>" + '<html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="theme-color" content="#070b14" media="(prefers-color-scheme: dark)">'
  + '<meta name="theme-color" content="#e7eef7" media="(prefers-color-scheme: light)">'
  + '<meta name="color-scheme" content="dark light">'
  + '<meta name="robots" content="noindex">'
  + "<title>" + escapeHtml(fullName) + " — Contact</title>"
  + '<link rel="icon" href="data:,">'
  + (photoHref ? '<link rel="preload" as="image" href="' + escapeHtml(photoHref) + '">' : "")
  + "<style>" + css + "</style></head><body>"
  + '<div class="sky" aria-hidden="true"><span class="orb orb-a"></span><span class="orb orb-b"></span><span class="orb orb-c"></span></div>'
  + '<main class="stage">'
  + '<header class="hero">'
  + '<div class="avatar' + (photoHref ? "" : " no-photo") + '">'
  + (photoHref
    ? '<img src="' + escapeHtml(photoHref) + '" width="480" height="480" alt="' + escapeHtml(fullName) + '" onerror="this.parentNode.classList.add(\'no-photo\')">'
    : "")
  + '<div class="mark" aria-hidden="true">' + escapeHtml(initials) + "</div>"
  + "</div>"
  + '<div class="identity"><h1>' + escapeHtml(fullName) + "</h1>" + phoneRow + toolRow + "</div>"
  + "</header>"
  + '<div class="dock"><div class="panel">'
  + actions
  + "</div></div>"
  + topicsChart()
  + moreBlock
  + logoBlock
  + "</main>" + scanSheet + "<script>" + script + "</" + "script></body></html>\n";

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, FILE), VCARD);
writeFileSync(join(outDir, "index.html"), HTML);
console.log("Wrote cards/" + (folder ? folder + "/" : "") + FILE + " and cards/" + (folder ? folder + "/" : "") + "index.html");
}

for (const card of CARDS) buildCard(card);
