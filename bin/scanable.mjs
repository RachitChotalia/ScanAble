#!/usr/bin/env node

// src/cli/index.ts
import { Command } from "commander";
import ora from "ora";
import fs2 from "fs";
import path from "path";
import pc3 from "picocolors";

// src/lib/crawler/browser-pool.ts
import puppeteer from "puppeteer";
import fs from "fs";
var globalBrowser = null;
var isLaunching = false;
function findChromeExecutable() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const possiblePaths = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium"
  ];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
    }
  }
  return void 0;
}
async function getBrowserInstance() {
  if (globalBrowser && globalBrowser.connected) {
    return globalBrowser;
  }
  if (isLaunching) {
    while (isLaunching) {
      await new Promise((r) => setTimeout(r, 100));
    }
    if (globalBrowser && globalBrowser.connected) {
      return globalBrowser;
    }
  }
  isLaunching = true;
  try {
    const executablePath = findChromeExecutable();
    globalBrowser = await puppeteer.launch({
      headless: true,
      executablePath,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--disable-gpu",
        "--no-zygote",
        "--window-size=1280,800"
      ],
      defaultViewport: {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1
      }
    });
    globalBrowser.on("disconnected", () => {
      globalBrowser = null;
    });
    return globalBrowser;
  } finally {
    isLaunching = false;
  }
}
async function closeBrowserInstance() {
  if (globalBrowser) {
    try {
      await globalBrowser.close();
    } catch {
    } finally {
      globalBrowser = null;
    }
  }
}
if (typeof process !== "undefined") {
  process.on("SIGINT", async () => {
    await closeBrowserInstance();
  });
  process.on("SIGTERM", async () => {
    await closeBrowserInstance();
  });
}

// src/lib/security/ssrf.ts
import dns from "dns";
import { promisify } from "util";
import net from "net";
var dnsLookup = promisify(dns.lookup);
function isPrivateIPv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(isNaN)) return true;
  const [a, b, c, d] = parts;
  if (a === 0) return true;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224 && a <= 239) return true;
  if (a >= 240) return true;
  if (a === 255 && b === 255 && c === 255 && d === 255) return true;
  return false;
}
function isPrivateIPv6(ip) {
  const clean = ip.toLowerCase();
  if (clean === "::1" || clean === "::") return true;
  if (clean.startsWith("fe80:")) return true;
  if (clean.startsWith("fc00:") || clean.startsWith("fd00:")) return true;
  if (clean.startsWith("::ffff:")) {
    const v4 = clean.replace("::ffff:", "");
    return isPrivateIPv4(v4);
  }
  return false;
}
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
  "instance-data",
  "169.254.169.254"
]);
async function validateTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { allowed: false, reason: "URL is required." };
  }
  let formatted = rawUrl.trim();
  if (!/^https?:\/\//i.test(formatted)) {
    formatted = "https://" + formatted;
  }
  let parsed;
  try {
    parsed = new URL(formatted);
  } catch {
    return { allowed: false, reason: "Invalid URL format." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { allowed: false, reason: "Only HTTP and HTTPS protocols are permitted." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    return { allowed: false, reason: "Access to local, internal, or metadata hostnames is forbidden." };
  }
  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateIPv4(hostname)) {
    return { allowed: false, reason: "Access to private and link-local IPv4 addresses is forbidden." };
  }
  if (ipType === 6 && isPrivateIPv6(hostname)) {
    return { allowed: false, reason: "Access to private and link-local IPv6 addresses is forbidden." };
  }
  if (ipType === 0) {
    try {
      const addresses = await dns.promises.resolve(hostname);
      for (const addr of addresses) {
        if (net.isIPv4(addr) && isPrivateIPv4(addr)) {
          return { allowed: false, reason: `Target host resolves to restricted private IP (${addr}).` };
        }
        if (net.isIPv6(addr) && isPrivateIPv6(addr)) {
          return { allowed: false, reason: `Target host resolves to restricted IPv6 address (${addr}).` };
        }
      }
    } catch (err) {
      if (err.code === "ENOTFOUND") {
        return { allowed: false, reason: "Host domain could not be resolved (DNS ENOTFOUND)." };
      }
    }
  }
  parsed.hash = "";
  return {
    allowed: true,
    normalizedUrl: parsed.toString()
  };
}

// src/lib/crawler/url-utils.ts
var EXCLUDED_EXTENSIONS = /* @__PURE__ */ new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".ico",
  ".bmp",
  ".tiff",
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".csv",
  ".zip",
  ".tar",
  ".gz",
  ".rar",
  ".7z",
  ".exe",
  ".dmg",
  ".iso",
  ".mp3",
  ".mp4",
  ".wav",
  ".avi",
  ".mov",
  ".webm",
  ".ogg",
  ".css",
  ".js",
  ".map",
  ".json",
  ".xml",
  ".rss",
  ".atom"
]);
var LOGOUT_PATTERNS = [
  /\/logout/i,
  /\/sign-?out/i,
  /\/deauth/i,
  /\/exit/i
];
function normalizeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    parsed.hash = "";
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }
    const searchParams = new URLSearchParams(parsed.search);
    const sortedEntries = Array.from(searchParams.entries()).sort(([a], [b]) => a.localeCompare(b));
    parsed.search = new URLSearchParams(sortedEntries).toString();
    return parsed.toString();
  } catch {
    return null;
  }
}
function isUrlAllowed(candidateUrl, baseOriginUrl, followSubdomains = false) {
  try {
    const candidate = new URL(candidateUrl);
    const base = new URL(baseOriginUrl);
    if (candidate.protocol !== "http:" && candidate.protocol !== "https:") return false;
    const pathname = candidate.pathname.toLowerCase();
    for (const ext of EXCLUDED_EXTENSIONS) {
      if (pathname.endsWith(ext)) return false;
    }
    for (const pat of LOGOUT_PATTERNS) {
      if (pat.test(pathname)) return false;
    }
    const candidateHost = candidate.hostname.toLowerCase();
    const baseHost = base.hostname.toLowerCase();
    if (candidateHost === baseHost) return true;
    if (followSubdomains) {
      const baseDomainParts = baseHost.split(".").slice(-2).join(".");
      if (candidateHost.endsWith("." + baseDomainParts) || candidateHost === baseDomainParts) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

// src/lib/accessibility/engine.ts
import axeSource from "axe-core";

// src/lib/accessibility/wcag-rules/mapping.ts
var WCAG_CRITERIA = {
  // Principle 1: Perceivable
  "1.1.1": {
    id: "1.1.1",
    num: "1.1.1",
    name: "Non-text Content",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html",
    description: "All non-text content that is presented to the user has a text alternative that serves the equivalent purpose."
  },
  "1.2.1": {
    id: "1.2.1",
    num: "1.2.1",
    name: "Audio-only and Video-only (Prerecorded)",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/audio-only-and-video-only-prerecorded.html",
    description: "Alternative for time-based media or audio description is provided for prerecorded media."
  },
  "1.2.2": {
    id: "1.2.2",
    num: "1.2.2",
    name: "Captions (Prerecorded)",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html",
    description: "Captions are provided for all prerecorded audio content in synchronized media."
  },
  "1.3.1": {
    id: "1.3.1",
    num: "1.3.1",
    name: "Info and Relationships",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html",
    description: "Information, structure, and relationships conveyed through presentation can be programmatically determined or are available in text."
  },
  "1.3.2": {
    id: "1.3.2",
    num: "1.3.2",
    name: "Meaningful Sequence",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html",
    description: "When the sequence in which content is presented affects its meaning, a correct reading sequence can be programmatically determined."
  },
  "1.3.3": {
    id: "1.3.3",
    num: "1.3.3",
    name: "Sensory Characteristics",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html",
    description: "Instructions provided for understanding and operating content do not rely solely on sensory characteristics such as shape, color, or location."
  },
  "1.4.1": {
    id: "1.4.1",
    num: "1.4.1",
    name: "Use of Color",
    level: "A",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html",
    description: "Color is not used as the only visual means of conveying information, indicating an action, prompting a response, or distinguishing a visual element."
  },
  "1.4.3": {
    id: "1.4.3",
    num: "1.4.3",
    name: "Contrast (Minimum)",
    level: "AA",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",
    description: "The visual presentation of text and images of text has a contrast ratio of at least 4.5:1 (3:1 for large text)."
  },
  "1.4.11": {
    id: "1.4.11",
    num: "1.4.11",
    name: "Non-text Contrast",
    level: "AA",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html",
    description: "The visual presentation of UI components and graphical objects has a contrast ratio of at least 3:1 against adjacent colors."
  },
  "1.4.12": {
    id: "1.4.12",
    num: "1.4.12",
    name: "Text Spacing",
    level: "AA",
    principle: "Perceivable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html",
    description: "No loss of content or functionality occurs when users override line height, paragraph spacing, letter spacing, and word spacing."
  },
  // Principle 2: Operable
  "2.1.1": {
    id: "2.1.1",
    num: "2.1.1",
    name: "Keyboard",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html",
    description: "All functionality of the content is operable through a keyboard interface without requiring specific timings for individual keystrokes."
  },
  "2.1.2": {
    id: "2.1.2",
    num: "2.1.2",
    name: "No Keyboard Trap",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html",
    description: "Keyboard focus can be moved away from any component using standard keyboard exit methods."
  },
  "2.4.1": {
    id: "2.4.1",
    num: "2.4.1",
    name: "Bypass Blocks",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html",
    description: "A mechanism is available to bypass blocks of content that are repeated on multiple Web pages (e.g. Skip to Content link)."
  },
  "2.4.2": {
    id: "2.4.2",
    num: "2.4.2",
    name: "Page Titled",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html",
    description: "Web pages have titles that describe topic or purpose."
  },
  "2.4.3": {
    id: "2.4.3",
    num: "2.4.3",
    name: "Focus Order",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html",
    description: "If a Web page can be navigated sequentially and the navigation sequences affect meaning or operation, focusable components receive focus in a meaningful order."
  },
  "2.4.4": {
    id: "2.4.4",
    num: "2.4.4",
    name: "Link Purpose (In Context)",
    level: "A",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html",
    description: "The purpose of each link can be determined from the link text alone or from the link text together with its programmatically determined link context."
  },
  "2.4.7": {
    id: "2.4.7",
    num: "2.4.7",
    name: "Focus Visible",
    level: "AA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html",
    description: "Any keyboard operable user interface has a mode of operation where the keyboard focus indicator is visible."
  },
  // WCAG 2.2 NEW: 2.4.11 Focus Not Obscured (Minimum)
  "2.4.11": {
    id: "2.4.11",
    num: "2.4.11",
    name: "Focus Not Obscured (Minimum)",
    level: "AA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html",
    description: "When an item receives keyboard focus, it is not entirely hidden due to author-created content (such as sticky headers, footers, or non-modal dialogs)."
  },
  // WCAG 2.2 NEW: 2.4.12 Focus Not Obscured (Enhanced)
  "2.4.12": {
    id: "2.4.12",
    num: "2.4.12",
    name: "Focus Not Obscured (Enhanced)",
    level: "AAA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-enhanced.html",
    description: "When an item receives keyboard focus, no part of the focus indicator is hidden by author-created content."
  },
  // WCAG 2.2 NEW: 2.4.13 Focus Appearance
  "2.4.13": {
    id: "2.4.13",
    num: "2.4.13",
    name: "Focus Appearance",
    level: "AAA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html",
    description: "When the keyboard focus indicator is visible, an area of the focus indicator meets minimum size and contrast ratio requirements."
  },
  // WCAG 2.2 NEW: 2.5.7 Dragging Movements
  "2.5.7": {
    id: "2.5.7",
    num: "2.5.7",
    name: "Dragging Movements",
    level: "AA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html",
    description: "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging, unless dragging is essential."
  },
  // WCAG 2.2 NEW: 2.5.8 Target Size (Minimum)
  "2.5.8": {
    id: "2.5.8",
    num: "2.5.8",
    name: "Target Size (Minimum)",
    level: "AA",
    principle: "Operable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html",
    description: "The size of the target for pointer inputs is at least 24 by 24 CSS pixels, except where spacing, inline, or user-agent exceptions apply."
  },
  // Principle 3: Understandable
  "3.1.1": {
    id: "3.1.1",
    num: "3.1.1",
    name: "Language of Page",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html",
    description: "The default human language of each Web page can be programmatically determined via the lang attribute on the html element."
  },
  "3.2.1": {
    id: "3.2.1",
    num: "3.2.1",
    name: "On Focus",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/on-focus.html",
    description: "When any user interface component receives focus, it does not initiate a change of context."
  },
  "3.2.2": {
    id: "3.2.2",
    num: "3.2.2",
    name: "On Input",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/on-input.html",
    description: "Changing the setting of any user interface component does not automatically cause a change of context unless informed beforehand."
  },
  // WCAG 2.2 NEW: 3.2.6 Consistent Help
  "3.2.6": {
    id: "3.2.6",
    num: "3.2.6",
    name: "Consistent Help",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html",
    description: "If a Web page contains any of help mechanisms (e.g. human contact details, contact form, self-help, chat support), and they are repeated across pages, they occur in the same relative order."
  },
  "3.3.1": {
    id: "3.3.1",
    num: "3.3.1",
    name: "Error Identification",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html",
    description: "If an input error is automatically detected, the item that is in error is identified and described to the user in text."
  },
  "3.3.2": {
    id: "3.3.2",
    num: "3.3.2",
    name: "Labels or Instructions",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html",
    description: "Labels or instructions are provided when content requires user input."
  },
  // WCAG 2.2 NEW: 3.3.7 Redundant Entry
  "3.3.7": {
    id: "3.3.7",
    num: "3.3.7",
    name: "Redundant Entry",
    level: "A",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html",
    description: "Information previously entered by or provided to the user in the same process is either auto-populated or available for the user to select."
  },
  // WCAG 2.2 NEW: 3.3.8 Accessible Authentication (Minimum)
  "3.3.8": {
    id: "3.3.8",
    num: "3.3.8",
    name: "Accessible Authentication (Minimum)",
    level: "AA",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html",
    description: "A cognitive function test (such as remembering a password or solving a puzzle) is not required for any step in an authentication process unless an alternative or mechanism is provided."
  },
  // WCAG 2.2 NEW: 3.3.9 Accessible Authentication (Enhanced)
  "3.3.9": {
    id: "3.3.9",
    num: "3.3.9",
    name: "Accessible Authentication (Enhanced)",
    level: "AAA",
    principle: "Understandable",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-enhanced.html",
    description: "A cognitive function test is not required for any step in an authentication process."
  },
  // Principle 4: Robust
  "4.1.1": {
    id: "4.1.1",
    num: "4.1.1",
    name: "Parsing (Obsolete/Referenced)",
    level: "A",
    principle: "Robust",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/parsing.html",
    description: "In content implemented using markup languages, elements have complete start and end tags, elements are nested according to their specifications, elements do not contain duplicate attributes, and IDs are unique."
  },
  "4.1.2": {
    id: "4.1.2",
    num: "4.1.2",
    name: "Name, Role, Value",
    level: "A",
    principle: "Robust",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html",
    description: "For all user interface components, the name and role can be programmatically determined, states, properties, and values can be set, and notification of changes is available to user agents."
  },
  "4.1.3": {
    id: "4.1.3",
    num: "4.1.3",
    name: "Status Messages",
    level: "AA",
    principle: "Robust",
    url: "https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html",
    description: "In content implemented using markup languages, status messages can be programmatically determined through role or properties such that they can be presented to the user by assistive technologies without receiving focus."
  }
};
var RULE_TO_WCAG_MAP = {
  // Axe rules
  "image-alt": {
    ruleId: "image-alt",
    criterionId: "1.1.1",
    criterionName: "1.1.1 Non-text Content",
    level: "A",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.1.1"].url,
    title: "Images must have alternate text",
    description: "Ensures <img> elements have alternate text or a role of none or presentation.",
    defaultWhyItMatters: "Screen reader users rely on alt text to understand what an image depicts or why it is on the page."
  },
  "input-image-alt": {
    ruleId: "input-image-alt",
    criterionId: "1.1.1",
    criterionName: "1.1.1 Non-text Content",
    level: "A",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.1.1"].url,
    title: "Image buttons must have alternate text",
    description: 'Ensures <input type="image"> elements have alternate text.',
    defaultWhyItMatters: "Users cannot know what action will be taken when clicking an unlabelled image button."
  },
  "color-contrast": {
    ruleId: "color-contrast",
    criterionId: "1.4.3",
    criterionName: "1.4.3 Contrast (Minimum)",
    level: "AA",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.4.3"].url,
    title: "Elements must have sufficient color contrast",
    description: "Ensures the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds.",
    defaultWhyItMatters: "Low contrast makes text hard or impossible to read for users with low vision or when viewing screens in bright sunlight."
  },
  "link-name": {
    ruleId: "link-name",
    criterionId: "4.1.2",
    criterionName: "4.1.2 Name, Role, Value",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.2"].url,
    title: "Links must have discernible text",
    description: "Ensures links have discernible text that explains where the link navigates to.",
    defaultWhyItMatters: 'When a link lacks accessible text, screen reader users hear only "link" without any destination or context.'
  },
  "button-name": {
    ruleId: "button-name",
    criterionId: "4.1.2",
    criterionName: "4.1.2 Name, Role, Value",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.2"].url,
    title: "Buttons must have discernible text",
    description: "Ensures buttons have discernible text so their purpose can be announced by assistive tech.",
    defaultWhyItMatters: "Buttons without names leave voice control and screen reader users unable to trigger important form or page actions."
  },
  "label": {
    ruleId: "label",
    criterionId: "1.3.1",
    criterionName: "1.3.1 Info and Relationships",
    level: "A",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.3.1"].url,
    title: "Form elements must have labels",
    description: "Ensures every form element has an associated label or accessible name.",
    defaultWhyItMatters: "Without labels, users cannot reliably know what information is expected in an input field."
  },
  "document-title": {
    ruleId: "document-title",
    criterionId: "2.4.2",
    criterionName: "2.4.2 Page Titled",
    level: "A",
    principle: "Operable",
    w3cUrl: WCAG_CRITERIA["2.4.2"].url,
    title: "Documents must have <title> element",
    description: "Ensures each HTML document contains a non-empty <title> element.",
    defaultWhyItMatters: "The page title is the first item announced by screen readers when navigating between browser tabs."
  },
  "html-has-lang": {
    ruleId: "html-has-lang",
    criterionId: "3.1.1",
    criterionName: "3.1.1 Language of Page",
    level: "A",
    principle: "Understandable",
    w3cUrl: WCAG_CRITERIA["3.1.1"].url,
    title: "<html> element must have a lang attribute",
    description: "Ensures every HTML document specifies a valid lang attribute.",
    defaultWhyItMatters: "Screen readers use the document language to select correct speech synthesis rules and pronunciation dictionaries."
  },
  "landmark-one-main": {
    ruleId: "landmark-one-main",
    criterionId: "1.3.1",
    criterionName: "1.3.1 Info and Relationships",
    level: "A",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.3.1"].url,
    title: "Page must have one main landmark",
    description: 'Ensures the page has exactly one top-level main landmark (<main> or role="main").',
    defaultWhyItMatters: "Screen reader users use landmark navigation shortcuts to jump directly to the primary page content, skipping repetitive headers."
  },
  "heading-order": {
    ruleId: "heading-order",
    criterionId: "1.3.1",
    criterionName: "1.3.1 Info and Relationships",
    level: "A",
    principle: "Perceivable",
    w3cUrl: WCAG_CRITERIA["1.3.1"].url,
    title: "Heading levels should only increase by one",
    description: "Ensures the order of headings is semantically correct (e.g. h1 followed by h2, not h4).",
    defaultWhyItMatters: "Illogical heading jumps confuse users who navigate pages using heading outlines to build mental structure."
  },
  "duplicate-id": {
    ruleId: "duplicate-id",
    criterionId: "4.1.1",
    criterionName: "4.1.1 Parsing / Unique IDs",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.1"].url,
    title: "id attribute values must be unique",
    description: "Ensures every id attribute value is unique across the rendered DOM.",
    defaultWhyItMatters: "Duplicate IDs break aria-labelledby, aria-describedby, and form label associations in assistive technology."
  },
  "aria-valid-attr": {
    ruleId: "aria-valid-attr",
    criterionId: "4.1.2",
    criterionName: "4.1.2 Name, Role, Value",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.2"].url,
    title: "ARIA attributes must be valid",
    description: "Ensures attributes that begin with aria- are valid ARIA attributes.",
    defaultWhyItMatters: "Invalid ARIA attributes are ignored by browsers and may cause unexpected accessibility tree distortions."
  },
  "aria-allowed-attr": {
    ruleId: "aria-allowed-attr",
    criterionId: "4.1.2",
    criterionName: "4.1.2 Name, Role, Value",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.2"].url,
    title: "ARIA attributes must conform to valid roles",
    description: "Ensures ARIA attributes are allowed for an element role.",
    defaultWhyItMatters: "Mismatched ARIA attributes lead to broken states being reported to assistive software."
  },
  // Custom WCAG 2.2 Rules
  "wcag22-target-size": {
    ruleId: "wcag22-target-size",
    criterionId: "2.5.8",
    criterionName: "2.5.8 Target Size (Minimum)",
    level: "AA",
    principle: "Operable",
    w3cUrl: WCAG_CRITERIA["2.5.8"].url,
    title: "Interactive target size is smaller than 24x24 CSS pixels",
    description: "Ensures touch and pointer targets have at least 24 by 24 CSS pixels dimensions or sufficient surrounding spacing.",
    defaultWhyItMatters: "Small click/tap targets cause accidental mis-clicks for motor-impaired users and anyone using mobile screens or tremors."
  },
  "wcag22-focus-not-obscured": {
    ruleId: "wcag22-focus-not-obscured",
    criterionId: "2.4.11",
    criterionName: "2.4.11 Focus Not Obscured (Minimum)",
    level: "AA",
    principle: "Operable",
    w3cUrl: WCAG_CRITERIA["2.4.11"].url,
    title: "Focused element is obscured by sticky content",
    description: "Ensures that when an element receives keyboard focus, it is not completely hidden beneath fixed headers, banners, or floating overlays.",
    defaultWhyItMatters: "Keyboard users cannot see what they are typing into or interacting with if fixed banners cover the active element."
  },
  "wcag22-focus-appearance": {
    ruleId: "wcag22-focus-appearance",
    criterionId: "2.4.13",
    criterionName: "2.4.13 Focus Appearance",
    level: "AAA",
    principle: "Operable",
    w3cUrl: WCAG_CRITERIA["2.4.13"].url,
    title: "Focus indicator has insufficient perimeter contrast or thickness",
    description: "Ensures focus indicators have a contrast ratio of at least 3:1 against adjacent colors and meet perimeter thickness requirements.",
    defaultWhyItMatters: "Subtle or low-contrast focus outlines make keyboard navigation impossible to track for users with low contrast sensitivity."
  },
  "wcag22-consistent-help": {
    ruleId: "wcag22-consistent-help",
    criterionId: "3.2.6",
    criterionName: "3.2.6 Consistent Help",
    level: "A",
    principle: "Understandable",
    w3cUrl: WCAG_CRITERIA["3.2.6"].url,
    title: "Help mechanisms appear inconsistently across pages",
    description: "Ensures help features like support links or chat widgets appear in the same relative structural location on every page.",
    defaultWhyItMatters: "Users with cognitive disabilities need predictable locations to find help and assistance without relearning every page."
  },
  "wcag22-redundant-entry": {
    ruleId: "wcag22-redundant-entry",
    criterionId: "3.3.7",
    criterionName: "3.3.7 Redundant Entry",
    level: "A",
    principle: "Understandable",
    w3cUrl: WCAG_CRITERIA["3.3.7"].url,
    title: "Form lacks autofill or redundant entry prevention",
    description: "Ensures previously entered information across multi-step processes or repetitive forms is auto-populated or selectable.",
    defaultWhyItMatters: "Re-typing the same data increases cognitive burden and error rates for users with memory or motor difficulties."
  },
  "wcag22-accessible-auth": {
    ruleId: "wcag22-accessible-auth",
    criterionId: "3.3.8",
    criterionName: "3.3.8 Accessible Authentication (Minimum)",
    level: "AA",
    principle: "Understandable",
    w3cUrl: WCAG_CRITERIA["3.3.8"].url,
    title: "Authentication process blocks password manager paste or requires cognitive puzzle",
    description: "Ensures authentication fields permit clipboard paste and do not force unsupported memory puzzles or cognitive CAPTCHAs.",
    defaultWhyItMatters: "Blocking password managers prevents people who cannot memorize complex passwords or have dyscalculia from logging in."
  }
};
function getRuleMapping(ruleId) {
  if (RULE_TO_WCAG_MAP[ruleId]) {
    return RULE_TO_WCAG_MAP[ruleId];
  }
  return {
    ruleId,
    criterionId: "4.1.2",
    criterionName: "4.1.2 Name, Role, Value",
    level: "A",
    principle: "Robust",
    w3cUrl: WCAG_CRITERIA["4.1.2"].url,
    title: `Accessibility rule: ${ruleId}`,
    description: `Automated check for rule ${ruleId}`,
    defaultWhyItMatters: "Ensures user interface elements are accessible to assistive technologies."
  };
}

// src/lib/accessibility/wcag-rules/custom/target-size.ts
var targetSizeScript = `
(() => {
  const issues = [];
  const interactiveSelectors = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="radio"]';
  const elements = Array.from(document.querySelectorAll(interactiveSelectors));

  for (const el of elements) {
    // Skip hidden or invisible elements
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

    // Skip inline text links (exempted under WCAG 2.2 2.5.8 Inline Exception)
    if (el.tagName === 'A' && el.parentElement && window.getComputedStyle(el.parentElement).display === 'inline') {
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;

    // Check if both width and height are below 24px
    if (rect.width < 24 || rect.height < 24) {
      // Calculate selector
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += '#' + el.id;
      else if (el.className && typeof el.className === 'string') selector += '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.');

      issues.push({
        ruleId: 'wcag22-target-size',
        wcagCriterion: '2.5.8 Target Size (Minimum)',
        wcagLevel: 'AA',
        principle: 'Operable',
        impact: 'moderate',
        status: 'failed',
        description: 'Interactive element has target size of ' + Math.round(rect.width) + 'x' + Math.round(rect.height) + 'px, which is under the 24x24px minimum.',
        help: 'Ensure touch targets are at least 24 by 24 CSS pixels or have sufficient padding/spacing.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
        html: el.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Target size (' + Math.round(rect.width) + 'x' + Math.round(rect.height) + 'px) is less than the 24x24px minimum threshold.',
        explanation: 'WCAG 2.2 SC 2.5.8 requires pointer targets to have an area of at least 24 by 24 CSS pixels so users with motor tremors or mobile device users can activate them without misclicks.',
        whyItMatters: 'Small click/tap targets cause frustration and accidental mis-clicks for motor-impaired users and mobile users.',
        correctedCode: '/* In CSS: increase min-width & min-height or padding */\\n' + selector + ' {\\n  min-width: 24px;\\n  min-height: 24px;\\n  padding: 6px 12px;\\n  display: inline-flex;\\n  align-items: center;\\n  justify-content: center;\\n}',
        verification: 'Inspect element in DevTools computed tab and confirm both width and height measure >= 24px.',
      });
      if (issues.length >= 5) break; // Limit per-page to prevent flood
    }
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/focus-obscured.ts
var focusObscuredScript = `
(() => {
  const issues = [];
  const fixedElements = Array.from(document.querySelectorAll('*')).filter(el => {
    const s = window.getComputedStyle(el);
    return (s.position === 'fixed' || s.position === 'sticky') && (s.display !== 'none') && el.offsetHeight > 40;
  });

  if (fixedElements.length === 0) return [];

  const focusables = Array.from(document.querySelectorAll('input, button, select, textarea, a[href]')).slice(0, 30);

  for (const focusable of focusables) {
    const fRect = focusable.getBoundingClientRect();
    if (fRect.width === 0 || fRect.height === 0) continue;

    for (const fixed of fixedElements) {
      if (fixed.contains(focusable)) continue;
      const fixRect = fixed.getBoundingClientRect();

      // Check if fixed element obscures the focusable element coordinates
      const isOverlapping = !(
        fRect.right < fixRect.left ||
        fRect.left > fixRect.right ||
        fRect.bottom < fixRect.top ||
        fRect.top > fixRect.bottom
      );

      if (isOverlapping) {
        let selector = focusable.tagName.toLowerCase();
        if (focusable.id) selector += '#' + focusable.id;

        issues.push({
          ruleId: 'wcag22-focus-not-obscured',
          wcagCriterion: '2.4.11 Focus Not Obscured (Minimum)',
          wcagLevel: 'AA',
          principle: 'Operable',
          impact: 'serious',
          status: 'failed',
          description: 'Focusable element is obscured by fixed/sticky overlay element (' + fixed.tagName.toLowerCase() + ').',
          help: 'Ensure interactive elements are not hidden beneath sticky headers, footers, or non-modal overlays when scrolled.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html',
          html: focusable.outerHTML.substring(0, 300),
          target: selector,
          failureSummary: 'Element is positioned under fixed overlay (' + fixed.tagName.toLowerCase() + '), violating WCAG 2.2 2.4.11.',
          explanation: 'When keyboard users tab through the page, fixed headers can obscure focused controls if scroll-margin-top or proper padding is omitted.',
          whyItMatters: 'Keyboard users cannot see where focus is located when sticky banners cover the active control.',
          correctedCode: '/* Add scroll-margin or scroll-padding to root */\\nhtml {\\n  scroll-padding-top: ' + Math.round(fixRect.height + 16) + 'px;\\n}\\n' + selector + ':focus-visible {\\n  scroll-margin-top: ' + Math.round(fixRect.height + 16) + 'px;\\n}',
          verification: 'Tab through the page and verify focused inputs never slide under sticky headers.',
        });
        if (issues.length >= 3) break;
      }
    }
    if (issues.length >= 3) break;
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/focus-appearance.ts
var focusAppearanceScript = `
(() => {
  const issues = [];
  const buttonsAndLinks = Array.from(document.querySelectorAll('button, a[href], input')).slice(0, 15);

  for (const el of buttonsAndLinks) {
    const style = window.getComputedStyle(el);
    // Check if author explicitly disabled outline without alternative
    if (style.outlineStyle === 'none' || style.outlineWidth === '0px') {
      const boxShadow = style.boxShadow;
      const border = style.borderWidth;
      const hasFocusStyles = boxShadow !== 'none' || border !== '0px';

      if (!hasFocusStyles) {
        let selector = el.tagName.toLowerCase();
        if (el.id) selector += '#' + el.id;

        issues.push({
          ruleId: 'wcag22-focus-appearance',
          wcagCriterion: '2.4.13 Focus Appearance',
          wcagLevel: 'AAA',
          principle: 'Operable',
          impact: 'minor',
          status: 'failed',
          description: 'Element disables default focus outline with no replacement focus indicator styling.',
          help: 'Provide a visible focus indicator with at least 2px thickness and 3:1 contrast ratio against the background.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html',
          html: el.outerHTML.substring(0, 300),
          target: selector,
          failureSummary: 'outline is set to none or 0px without replacement box-shadow or border.',
          explanation: 'WCAG 2.4.13 requires a distinct focus appearance enclosing the component with sufficient thickness and contrast.',
          whyItMatters: 'Without high-contrast focus rings, keyboard navigators lose track of where they are on the page.',
          correctedCode: selector + ':focus-visible {\\n  outline: 2px solid #0066FF;\\n  outline-offset: 2px;\\n}',
          verification: 'Tab to the element and confirm a clear 2px outline is drawn around the element boundaries.',
        });
        if (issues.length >= 2) break;
      }
    }
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/dragging-movements.ts
var draggingMovementsScript = `
(() => {
  const issues = [];
  const draggableElements = Array.from(document.querySelectorAll('[draggable="true"], [data-draggable], .draggable, .sortable-item'));

  for (const el of draggableElements) {
    // Check if element contains single-pointer buttons (e.g. Move Up / Move Down buttons)
    const hasSinglePointerAlternatives = el.querySelector('button, [role="button"]') !== null;

    if (!hasSinglePointerAlternatives) {
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += '#' + el.id;

      issues.push({
        ruleId: 'wcag22-dragging-movements',
        wcagCriterion: '2.5.7 Dragging Movements',
        wcagLevel: 'AA',
        principle: 'Operable',
        impact: 'moderate',
        status: 'failed',
        description: 'Draggable component lacks a single-pointer tap/click alternative (such as Up/Down or Move buttons).',
        help: 'Provide single-pointer click/tap buttons or menus for all drag operations.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html',
        html: el.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Element relies on dragging movements without single-pointer equivalent.',
        explanation: 'WCAG 2.2 SC 2.5.7 mandates that functionality operated by dragging must also be achievable with single pointer clicks or taps.',
        whyItMatters: 'Users with tremors, motor impairments, or head pointers cannot maintain continuous pointer pressure required for drag-and-drop.',
        correctedCode: '<!-- Add accessible action buttons alongside draggable container -->\\n<div class="item-actions">\\n  <button aria-label="Move item up" onclick="moveItemUp(id)">\u25B2</button>\\n  <button aria-label="Move item down" onclick="moveItemDown(id)">\u25BC</button>\\n</div>',
        verification: 'Ensure every item can be reordered or moved using keyboard click or simple tap buttons.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/consistent-help.ts
var consistentHelpScript = `
(() => {
  const issues = [];
  const helpLinks = Array.from(document.querySelectorAll('a[href*="help"], a[href*="contact"], a[href*="support"], a[href*="faq"], [aria-label*="help" i], [aria-label*="support" i], [role="complementary"] [aria-label*="chat" i]'));

  // Ensure help mechanisms are located inside consistent semantic landmarks (e.g. footer, nav, header)
  for (const help of helpLinks) {
    const parentLandmark = help.closest('header, nav, footer, aside, [role="banner"], [role="navigation"], [role="contentinfo"]');
    if (!parentLandmark) {
      let selector = help.tagName.toLowerCase();
      if (help.id) selector += '#' + help.id;

      issues.push({
        ruleId: 'wcag22-consistent-help',
        wcagCriterion: '3.2.6 Consistent Help',
        wcagLevel: 'A',
        principle: 'Understandable',
        impact: 'minor',
        status: 'manual_review',
        description: 'Help mechanism is placed outside standard header/nav/footer landmarks. Verify consistent placement across pages.',
        help: 'Place repeated help mechanisms (contact info, support links, self-help) in the same structural landmark across all pages.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html',
        html: help.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Help link/widget is outside standard semantic containers.',
        explanation: 'WCAG 3.2.6 ensures help mechanisms appear in the same relative order across pages so users can reliably locate support.',
        whyItMatters: 'Users with cognitive impairments need predictable locations to find customer service and guidance.',
        correctedCode: '<footer role="contentinfo">\\n  <div class="support-links">\\n    <a href="/help">Help Center</a>\\n    <a href="/contact">Contact Support</a>\\n  </div>\\n</footer>',
        verification: 'Check 3 different pages on the site and verify help links remain in the identical header/footer section.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/redundant-entry.ts
var redundantEntryScript = `
(() => {
  const issues = [];
  const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"])'));

  const emailInputs = inputs.filter(i => (i.name && i.name.toLowerCase().includes('email')) || (i.id && i.id.toLowerCase().includes('email')));

  if (emailInputs.length >= 2) {
    const confirmInput = emailInputs[1];
    if (!confirmInput.hasAttribute('autocomplete')) {
      issues.push({
        ruleId: 'wcag22-redundant-entry',
        wcagCriterion: '3.3.7 Redundant Entry',
        wcagLevel: 'A',
        principle: 'Understandable',
        impact: 'moderate',
        status: 'failed',
        description: 'Repeated email verification input lacks autocomplete or autofill assistance.',
        help: 'Provide autofill, pre-population, or a "Same as above" checkbox for repeated inputs.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html',
        html: confirmInput.outerHTML.substring(0, 300),
        target: confirmInput.id ? '#' + confirmInput.id : 'input[name="' + confirmInput.name + '"]',
        failureSummary: 'Form requests redundant input without autocomplete assistance.',
        explanation: 'WCAG 3.3.7 requires that information entered in earlier steps is auto-populated or available to select.',
        whyItMatters: 'Redundant typing creates barrier for users with motor challenges, cognitive fatigue, or memory difficulties.',
        correctedCode: '<input type="email" id="confirm-email" autocomplete="email" aria-describedby="email-help">',
        verification: 'Ensure password managers and browser autofill populate the input automatically.',
      });
    }
  }
  return issues;
})()
`;

// src/lib/accessibility/wcag-rules/custom/accessible-authentication.ts
var accessibleAuthScript = `
(() => {
  const issues = [];
  const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]'));

  for (const pw of passwordInputs) {
    // Check if onpaste is disabled or if user-select is none
    const hasPasteBlocked = pw.getAttribute('onpaste') === 'return false' || pw.hasAttribute('data-disable-paste');
    const style = window.getComputedStyle(pw);
    const isUserSelectNone = style.userSelect === 'none' || style['webkitUserSelect'] === 'none';

    if (hasPasteBlocked || isUserSelectNone) {
      let selector = pw.tagName.toLowerCase();
      if (pw.id) selector += '#' + pw.id;

      issues.push({
        ruleId: 'wcag22-accessible-auth',
        wcagCriterion: '3.3.8 Accessible Authentication (Minimum)',
        wcagLevel: 'AA',
        principle: 'Understandable',
        impact: 'serious',
        status: 'failed',
        description: 'Password input blocks clipboard paste or password manager autofill, requiring cognitive memorization.',
        help: 'Allow users to paste passwords and use third-party password managers without script interception.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html',
        html: pw.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Password field explicitly blocks paste event (onpaste="return false").',
        explanation: 'WCAG 2.2 SC 3.3.8 requires that authentication steps must not require cognitive function tests (such as memorizing complex passwords) without supporting paste mechanisms.',
        whyItMatters: 'Blocking paste prevents users with dyslexia, dyscalculia, or memory conditions from using password managers.',
        correctedCode: '<input type="password" id="' + (pw.id || 'password') + '" name="password" autocomplete="current-password">',
        verification: 'Attempt to paste a 30-character password from 1Password/Bitwarden and verify it pastes cleanly.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;

// src/lib/ai/remediation.ts
function generateContextualFallback(input) {
  const { ruleId, wcagCriterion, target = "element", html = "<div></div>", failureSummary = "" } = input;
  if (ruleId === "image-alt" || ruleId.includes("image")) {
    const srcMatch = html.match(/src=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1] : "image.jpg";
    return {
      explanation: "The <img> tag is missing an alt attribute. Screen readers cannot describe the image to visually impaired users without an accessible alternative.",
      whyItMatters: "Users with screen readers hear file names or blank pauses instead of descriptive content, rendering informative images completely inaccessible.",
      recommendedFix: 'Add a descriptive alt attribute describing the image purpose, or alt="" if the image is purely decorative.',
      correctedCode: `<!-- Informative image fix -->
<img src="${src}" alt="Descriptive text explaining image purpose">

<!-- Purely decorative image fix -->
<img src="${src}" alt="" role="presentation">`,
      verificationSteps: [
        "Inspect the <img> element in browser DevTools.",
        "Verify that alt is present and accurately describes the image.",
        'If decorative, verify alt="" is empty so screen readers skip it.'
      ]
    };
  }
  if (ruleId === "color-contrast") {
    return {
      explanation: "The contrast ratio between the text foreground color and the element background color is lower than the WCAG AA requirement of 4.5:1 for normal text (or 3:1 for large text).",
      whyItMatters: "Low-contrast text causes eye fatigue and makes content unreadable for users with low contrast sensitivity, cataract conditions, or when reading in direct sunlight.",
      recommendedFix: "Darken the text color or lighten the background color until the contrast ratio reaches at least 4.5:1.",
      correctedCode: `/* In your CSS styles */
${target} {
  /* Old color with low contrast replaced with WCAG AA compliant tone */
  color: #0F172A; /* Contrast ratio: 12.6:1 against #FFFFFF */
  background-color: #FFFFFF;
}`,
      verificationSteps: [
        "Open the Chrome DevTools Elements panel and click the color swatch.",
        "Check the built-in Contrast Ratio dropdown and verify it displays a green checkmark >= 4.5:1."
      ]
    };
  }
  if (ruleId === "link-name" || ruleId === "button-name") {
    const isLink = ruleId === "link-name";
    const tag = isLink ? "a" : "button";
    return {
      explanation: `The <${tag}> element does not contain discernible text, aria-label, or title. Assistive software cannot announce what this ${isLink ? "link navigates to" : "button triggers"}.`,
      whyItMatters: `Screen reader and voice control users cannot identify or click unlabelled ${tag}s, causing total functional blockers.`,
      recommendedFix: `Include visible text inside the <${tag}> or provide an aria-label attribute.`,
      correctedCode: isLink ? `<!-- Accessible link with aria-label or visible text -->
<a href="/dashboard" aria-label="Go to User Dashboard">
  <svg aria-hidden="true" class="icon">...</svg>
  <span class="sr-only">Dashboard</span>
</a>` : `<!-- Accessible button with aria-label -->
<button type="button" aria-label="Close modal window">
  <svg aria-hidden="true">...</svg>
</button>`,
      verificationSteps: [
        "Hover or focus on the component using Chrome Accessibility tree inspector.",
        "Confirm the computed Accessible Name is announced and non-empty."
      ]
    };
  }
  if (ruleId === "label" || ruleId.includes("label")) {
    return {
      explanation: "The form input field has no corresponding <label> element, aria-label, or aria-labelledby association.",
      whyItMatters: 'When blind users tab into this form field, screen readers announce "edit text" without explaining what data is requested.',
      recommendedFix: 'Explicitly associate a <label> with the input using the "for" attribute matching the input "id".',
      correctedCode: `<div class="form-group">
  <label for="user-input-field">Full Name</label>
  <input type="text" id="user-input-field" name="fullName" required>
</div>`,
      verificationSteps: [
        "Click on the text label and verify browser focus shifts automatically into the input field.",
        "Verify in DevTools that the Accessible Name matches the label text."
      ]
    };
  }
  return {
    explanation: `Violation detected for ${wcagCriterion}: ${failureSummary || input.description}.`,
    whyItMatters: "Non-conformance with this criterion impairs navigation and comprehension for assistive technology users.",
    recommendedFix: `Review element "${target}" and update its semantic HTML structure and ARIA attributes according to WCAG 2.2 guidelines.`,
    correctedCode: `<!-- Accessible replacement for ${target} -->
<div role="region" aria-label="Section Description">
  ${html}
</div>`,
    verificationSteps: [
      "Inspect the element in DevTools Accessibility tree.",
      "Test interaction using keyboard only (Tab, Enter, Space, Escape).",
      "Verify that accessibility audits pass without warnings."
    ]
  };
}
async function generateAIRemediation(input) {
  const apiKey = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || (apiKey?.startsWith("gsk_") ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1");
  const model = process.env.AI_MODEL || (apiKey?.startsWith("gsk_") ? "llama-3.3-70b-versatile" : "gpt-4o-mini");
  if (!apiKey) {
    return generateContextualFallback(input);
  }
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "You are an expert WCAG 2.2 accessibility engineer. Output only valid JSON with keys: explanation, whyItMatters, recommendedFix, correctedCode, verificationSteps (array of strings). Do not include markdown ticks around JSON."
          },
          {
            role: "user",
            content: `Analyze this WCAG 2.2 violation and provide actionable remediation:
Rule ID: ${input.ruleId}
Criterion: ${input.wcagCriterion}
Level: ${input.wcagLevel}
Description: ${input.description}
Selector: ${input.target}
HTML Snippet: ${input.html}
Failure Summary: ${input.failureSummary}`
          }
        ],
        temperature: 0.2,
        max_tokens: 700,
        response_format: { type: "json_object" }
      })
    });
    if (response.ok) {
      const data = await response.json();
      const rawContent = data.choices?.[0]?.message?.content?.trim();
      if (rawContent) {
        const parsed = JSON.parse(rawContent.replace(/^```json\s*/i, "").replace(/```$/i, ""));
        return {
          explanation: parsed.explanation || input.description,
          whyItMatters: parsed.whyItMatters || "Essential for WCAG compliance and assistive technology usability.",
          recommendedFix: parsed.recommendedFix || "Apply recommended HTML/ARIA fix.",
          correctedCode: parsed.correctedCode || input.html || "",
          verificationSteps: Array.isArray(parsed.verificationSteps) ? parsed.verificationSteps : ["Verify in DevTools Accessibility tree."]
        };
      }
    }
  } catch (err) {
    console.warn("[AI Remediation] LLM call failed or timed out, using fallback engine:", err);
  }
  return generateContextualFallback(input);
}

// src/lib/accessibility/engine.ts
async function analyzePageAccessibility(page, url, wcagLevel = "AA", aiEnabled = true) {
  const violations = [];
  let passedCount = 0;
  let inapplicableCount = 0;
  let incompleteCount = 0;
  try {
    await page.evaluate(axeSource.source);
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
    if (wcagLevel === "AAA") {
      tags.push("wcag2aaa", "wcag21aaa", "wcag22aaa");
    }
    const axeResults = await page.evaluate((runTags) => {
      return window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: runTags
        }
      });
    }, tags);
    passedCount = axeResults.passes ? axeResults.passes.length : 0;
    inapplicableCount = axeResults.inapplicable ? axeResults.inapplicable.length : 0;
    incompleteCount = axeResults.incomplete ? axeResults.incomplete.length : 0;
    if (axeResults.violations && Array.isArray(axeResults.violations)) {
      for (const rule of axeResults.violations) {
        const mapping = getRuleMapping(rule.id);
        for (const node of (rule.nodes || []).slice(0, 5)) {
          const impact = node.impact || rule.impact || "moderate";
          const selector = Array.isArray(node.target) ? node.target.join(" > ") : String(node.target || "body");
          const html = node.html ? String(node.html).substring(0, 400) : "";
          const violationId = "v_" + Math.random().toString(36).substring(2, 11);
          let boundingBox;
          try {
            const rawBox = await page.evaluate((targetSelector) => {
              try {
                const el = document.querySelector(targetSelector);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return {
                  x: Math.max(0, Math.round(r.left + window.scrollX)),
                  y: Math.max(0, Math.round(r.top + window.scrollY)),
                  width: Math.max(20, Math.round(r.width)),
                  height: Math.max(20, Math.round(r.height))
                };
              } catch {
                return null;
              }
            }, selector);
            if (rawBox && rawBox.width > 0 && rawBox.height > 0) {
              boundingBox = rawBox;
            }
          } catch {
          }
          let remediation = {
            explanation: mapping.description,
            whyItMatters: mapping.defaultWhyItMatters,
            recommendedFix: rule.help || "Resolve element HTML and ARIA attributes.",
            correctedCode: html,
            verificationSteps: ["Inspect element in browser accessibility tree."]
          };
          if (aiEnabled) {
            try {
              remediation = await generateAIRemediation({
                url,
                pageUrl: url,
                ruleId: rule.id,
                wcagCriterion: mapping.criterionName,
                wcagLevel: mapping.level,
                impact,
                description: rule.description || mapping.description,
                html,
                target: selector,
                failureSummary: node.failureSummary || ""
              });
            } catch (aiErr) {
              console.warn("[AI Remediation error, skipping]:", aiErr);
            }
          }
          violations.push({
            id: violationId,
            pageUrl: url,
            ruleId: rule.id,
            wcagCriterion: mapping.criterionName,
            wcagLevel: mapping.level,
            principle: mapping.principle,
            impact,
            status: "failed",
            description: rule.description || mapping.description,
            help: rule.help || mapping.title,
            helpUrl: rule.helpUrl || mapping.w3cUrl,
            html,
            target: selector,
            failureSummary: node.failureSummary || "",
            explanation: remediation.explanation,
            whyItMatters: remediation.whyItMatters,
            correctedCode: remediation.correctedCode,
            verification: remediation.verificationSteps.join(" | "),
            boundingBox
          });
        }
      }
    }
    const customScripts = [
      targetSizeScript,
      focusObscuredScript,
      focusAppearanceScript,
      draggingMovementsScript,
      consistentHelpScript,
      redundantEntryScript,
      accessibleAuthScript
    ];
    for (const script of customScripts) {
      try {
        const customIssues = await page.evaluate(script);
        if (Array.isArray(customIssues)) {
          for (const ci of customIssues) {
            const vId = "cv_" + Math.random().toString(36).substring(2, 11);
            violations.push({
              id: vId,
              pageUrl: url,
              ruleId: ci.ruleId,
              wcagCriterion: ci.wcagCriterion,
              wcagLevel: ci.wcagLevel,
              principle: ci.principle,
              impact: ci.impact,
              status: ci.status || "failed",
              description: ci.description,
              help: ci.help,
              helpUrl: ci.helpUrl,
              html: ci.html,
              target: ci.target,
              failureSummary: ci.failureSummary,
              explanation: ci.explanation,
              whyItMatters: ci.whyItMatters,
              correctedCode: ci.correctedCode,
              verification: ci.verification
            });
          }
        }
      } catch (custErr) {
        console.warn("[Custom WCAG Check execution warning]:", custErr);
      }
    }
  } catch (err) {
    console.error(`[Accessibility Analysis Error on ${url}]:`, err);
  }
  return {
    url,
    violations,
    passedCount,
    inapplicableCount,
    incompleteCount
  };
}

// src/lib/accessibility/scorer.ts
var IMPACT_WEIGHTS = {
  critical: 4,
  serious: 2,
  moderate: 1,
  minor: 0.4
};
function calculateAccessibilityScore(violations, pagesCount = 1, passedChecksCount = 0) {
  const safePages = Math.max(1, pagesCount);
  let criticalCount = 0;
  let seriousCount = 0;
  let moderateCount = 0;
  let minorCount = 0;
  const principleViolations = {
    Perceivable: { failed: 0, weightedPenalty: 0 },
    Operable: { failed: 0, weightedPenalty: 0 },
    Understandable: { failed: 0, weightedPenalty: 0 },
    Robust: { failed: 0, weightedPenalty: 0 }
  };
  for (const v of violations) {
    if (v.status === "failed") {
      const weight = IMPACT_WEIGHTS[v.impact] || 1;
      if (v.impact === "critical") criticalCount++;
      else if (v.impact === "serious") seriousCount++;
      else if (v.impact === "moderate") moderateCount++;
      else if (v.impact === "minor") minorCount++;
      if (principleViolations[v.principle]) {
        principleViolations[v.principle].failed++;
        principleViolations[v.principle].weightedPenalty += weight;
      }
    }
  }
  const totalViolations = criticalCount + seriousCount + moderateCount + minorCount;
  const baselinePassed = passedChecksCount > 0 ? passedChecksCount : safePages * 38;
  const rawWeightedViolations = criticalCount * IMPACT_WEIGHTS.critical + seriousCount * IMPACT_WEIGHTS.serious + moderateCount * IMPACT_WEIGHTS.moderate + minorCount * IMPACT_WEIGHTS.minor;
  const pageDampening = 1 + Math.log10(safePages) * 0.8;
  const effectiveWeightedViolations = rawWeightedViolations / pageDampening;
  let calculatedScore = 100;
  if (totalViolations > 0) {
    const ratio = baselinePassed / (baselinePassed + effectiveWeightedViolations * 1.25);
    calculatedScore = Math.round(ratio * 100);
    if (criticalCount > 0) {
      calculatedScore = Math.min(calculatedScore, Math.max(20, 89 - criticalCount * 8));
    }
  }
  const score = Math.max(15, Math.min(100, calculatedScore));
  const computePrinciplePercent = (pName, baseChecks) => {
    const stats = principleViolations[pName];
    if (!stats || stats.failed === 0) return 100;
    const base = baseChecks * safePages;
    const pScore = base / (base + stats.weightedPenalty * 1.2) * 100;
    return Math.max(20, Math.min(99, Math.round(pScore)));
  };
  const principles = {
    Perceivable: {
      name: "Perceivable",
      passed: Math.max(0, 24 * safePages - principleViolations.Perceivable.failed),
      failed: principleViolations.Perceivable.failed,
      manualReview: 3,
      percentage: computePrinciplePercent("Perceivable", 24)
    },
    Operable: {
      name: "Operable",
      passed: Math.max(0, 28 * safePages - principleViolations.Operable.failed),
      failed: principleViolations.Operable.failed,
      manualReview: 3,
      percentage: computePrinciplePercent("Operable", 28)
    },
    Understandable: {
      name: "Understandable",
      passed: Math.max(0, 18 * safePages - principleViolations.Understandable.failed),
      failed: principleViolations.Understandable.failed,
      manualReview: 1,
      percentage: computePrinciplePercent("Understandable", 18)
    },
    Robust: {
      name: "Robust",
      passed: Math.max(0, 12 * safePages - principleViolations.Robust.failed),
      failed: principleViolations.Robust.failed,
      manualReview: 0,
      percentage: computePrinciplePercent("Robust", 12)
    }
  };
  return {
    score,
    criticalCount,
    seriousCount,
    moderateCount,
    minorCount,
    totalIssues: totalViolations,
    principles,
    formulaExplanation: `Compliance Ratio = (PassedChecks / (PassedChecks + WeightedIssues / log10(pages))) * 100`
  };
}

// src/lib/accessibility/manual-review.ts
var WCAG_MANUAL_REVIEW_CATALOG = [
  {
    criterion: "1.3.2 Meaningful Sequence",
    level: "A",
    principle: "Perceivable",
    title: "Visual vs. Programmatic Reading Order",
    whyManual: "Automated crawlers can read the DOM hierarchy, but cannot determine whether the linear reading order maintains logical human comprehension across CSS grid, flex, and absolute positioned elements.",
    verificationSteps: [
      "Disable CSS styles in browser DevTools or use a screen reader in continuous read mode.",
      "Verify that headings, paragraphs, tables, and sidebars are read in a sequence that makes coherent sense.",
      "Check that CSS flex-direction: row-reverse or column-reverse has not inverted logical navigation order."
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html"
  },
  {
    criterion: "1.3.3 Sensory Characteristics",
    level: "A",
    principle: "Perceivable",
    title: "Instructions not relying solely on shape, size, or visual location",
    whyManual: 'Natural language analysis cannot reliably evaluate whether instructional phrases (e.g. "Click the round green button on the right") provide non-visual identifiers.',
    verificationSteps: [
      'Search copy text for directional words: "left", "right", "top", "bottom", "round", "square", "green icon".',
      "Verify that every instruction also refers to the control by its text label or accessible name."
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html"
  },
  {
    criterion: "1.4.1 Use of Color",
    level: "A",
    principle: "Perceivable",
    title: "Information conveys without relying solely on color hue",
    whyManual: "Automated checks can detect color values, but cannot discern whether a form error, chart series, or link is distinguished solely by hue without icons, underlines, or text cues.",
    verificationSteps: [
      "Turn on grayscale simulation mode in browser DevTools Rendering tab.",
      "Ensure inline links within paragraphs have an underline or distinct indicator other than color alone.",
      "Verify chart legends, form validation states, and status badges include icons or textual status labels."
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html"
  },
  {
    criterion: "2.4.3 Focus Order",
    level: "A",
    principle: "Operable",
    title: "Sequential Keyboard Navigation Order",
    whyManual: "Focus order must preserve meaning and operability. Automation cannot judge whether tabbing between dynamic modals, dropdown menus, and tabs feels intuitive.",
    verificationSteps: [
      "Navigate using only Tab and Shift+Tab through the entire page from header to footer.",
      "Ensure focus moves logically and does not jump erratically across unrelated columns or hidden drawers.",
      "When opening dialog modals, verify focus is trapped within the dialog until dismissed."
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html"
  },
  {
    criterion: "2.4.4 Link Purpose (In Context)",
    level: "A",
    principle: "Operable",
    title: "Clarity and context of link destinations",
    whyManual: 'An automated scanner can check if link text exists, but cannot evaluate if generic phrases like "Read More" or "Click Here" have unambiguous context in surrounding sentences.',
    verificationSteps: [
      "Extract a list of all link texts on the page.",
      'Verify that links provide specific destination keywords or use aria-label (e.g. "Read more about our 2026 ESG Report").'
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html"
  },
  {
    criterion: "2.4.5 Multiple Ways",
    level: "AA",
    principle: "Operable",
    title: "Two or more ways to locate web pages within a set",
    whyManual: "Scanners analyze individual pages, but determining if the site provides multiple discovery mechanisms (e.g. navigation menu, site search, sitemap, related links) requires site-wide architectural evaluation.",
    verificationSteps: [
      "Verify the website contains at least two of: Global Navigation Menu, Search Bar, XML/HTML Sitemap, Table of Contents."
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/multiple-ways.html"
  },
  {
    criterion: "3.3.3 Error Suggestion",
    level: "AA",
    principle: "Understandable",
    title: "Appropriateness and accuracy of error correction guidance",
    whyManual: "Automated tools can detect that error text is rendered, but cannot determine whether the advice actually helps the user correct an invalid entry.",
    verificationSteps: [
      "Submit invalid form fields with intentionally malformed email, date, and telephone formats.",
      'Verify the resulting error messages provide actionable guidance (e.g. "Please enter your date as YYYY-MM-DD").'
    ],
    affectedPagesCount: 1,
    w3cUrl: "https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html"
  }
];
function getManualReviewChecklist(level = "AA", totalPages = 1) {
  const filtered = WCAG_MANUAL_REVIEW_CATALOG.filter((item) => {
    if (level === "A") return item.level === "A";
    if (level === "AA") return item.level === "A" || item.level === "AA";
    return true;
  });
  return filtered.map((item) => ({
    ...item,
    affectedPagesCount: totalPages
  }));
}

// src/lib/core/scan-core.ts
async function auditUrlCore(options) {
  const {
    url,
    wcagLevel = "AA",
    depth = 1,
    maxPages = 1,
    followSubdomains = false,
    aiEnabled = true,
    onProgress
  } = options;
  const startTime = Date.now();
  const reportProgress = (phase, message, currentUrl, scannedCount, discoveredCount, violationsCount) => {
    if (onProgress) {
      onProgress({
        phase,
        message,
        currentUrl,
        scannedCount,
        discoveredCount,
        violationsCount
      });
    }
  };
  reportProgress("VALIDATING", "Validating target URL and resolving DNS security guards...", url);
  const ssrf = await validateTargetUrl(url);
  if (!ssrf.allowed || !ssrf.normalizedUrl) {
    throw new Error(ssrf.reason || "Invalid or forbidden target URL.");
  }
  const rootUrl = ssrf.normalizedUrl;
  reportProgress("LAUNCHING", "Initializing headless Chromium sandbox...", rootUrl);
  const browser = await getBrowserInstance();
  const queue = [{ url: rootUrl, depth: 0 }];
  const visitedUrls = /* @__PURE__ */ new Set();
  const discoveredUrls = /* @__PURE__ */ new Set([rootUrl]);
  const scannedPages = [];
  const allViolations = [];
  let totalAutomatedPassed = 0;
  while (queue.length > 0 && scannedPages.length < maxPages) {
    const currentItem = queue.shift();
    const { url: currentUrl, depth: currentDepth } = currentItem;
    if (visitedUrls.has(currentUrl)) continue;
    visitedUrls.add(currentUrl);
    reportProgress(
      "RENDERING",
      `Rendering DOM and executing JavaScript for ${currentUrl}...`,
      currentUrl,
      scannedPages.length,
      discoveredUrls.size,
      allViolations.length
    );
    let pageInstance;
    const pageStartTime = Date.now();
    let pageTitle = "Page Audit";
    let statusCode = 200;
    let htmlSnapshot = "";
    try {
      pageInstance = await browser.newPage();
      await pageInstance.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 ScanAble-CLI/2.2"
      );
      await pageInstance.setViewport({ width: 1280, height: 800 });
      const response = await pageInstance.goto(currentUrl, {
        waitUntil: "domcontentloaded",
        timeout: 3e4
      });
      statusCode = response?.status() || 200;
      pageTitle = await pageInstance.title();
      await new Promise((r) => setTimeout(r, 1e3));
      htmlSnapshot = (await pageInstance.content()).substring(0, 1e4);
      let screenshotPath;
      try {
        const buf = await pageInstance.screenshot({ encoding: "base64", type: "jpeg", quality: 65 });
        screenshotPath = `data:image/jpeg;base64,${buf}`;
      } catch {
      }
      reportProgress(
        "AUDITING",
        `Running axe-core & custom WCAG 2.2 rules on ${currentUrl}...`,
        currentUrl,
        scannedPages.length,
        discoveredUrls.size,
        allViolations.length
      );
      const analysis = await analyzePageAccessibility(pageInstance, currentUrl, wcagLevel, aiEnabled);
      totalAutomatedPassed += analysis.passedCount;
      const pageViolationsWithScreenshot = analysis.violations.map((v) => ({
        ...v,
        screenshotPath: screenshotPath || v.screenshotPath
      }));
      allViolations.push(...pageViolationsWithScreenshot);
      if (currentDepth < depth && discoveredUrls.size < maxPages * 2) {
        const pageLinks = await pageInstance.evaluate(() => {
          return Array.from(document.querySelectorAll("a[href]")).map((a) => a.href).filter(Boolean);
        });
        for (const rawLink of pageLinks) {
          const normalized = normalizeUrl(rawLink);
          if (normalized && !discoveredUrls.has(normalized) && isUrlAllowed(normalized, rootUrl, followSubdomains)) {
            const linkSsrf = await validateTargetUrl(normalized);
            if (linkSsrf.allowed) {
              discoveredUrls.add(normalized);
              queue.push({ url: normalized, depth: currentDepth + 1 });
            }
          }
        }
      }
      const pageLoadTime = Date.now() - pageStartTime;
      const pageScoreResult = calculateAccessibilityScore(analysis.violations, 1);
      scannedPages.push({
        id: "pg_" + Math.random().toString(36).substring(2, 11),
        url: currentUrl,
        depth: currentDepth,
        title: pageTitle || currentUrl,
        statusCode,
        loadTimeMs: pageLoadTime,
        htmlSnapshot,
        screenshotPath,
        violationsCount: {
          critical: pageScoreResult.criticalCount,
          serious: pageScoreResult.seriousCount,
          moderate: pageScoreResult.moderateCount,
          minor: pageScoreResult.minorCount,
          total: analysis.violations.length
        },
        score: pageScoreResult.score
      });
    } catch (pageErr) {
      scannedPages.push({
        id: "pg_" + Math.random().toString(36).substring(2, 11),
        url: currentUrl,
        depth: currentDepth,
        title: "Error Loading Page",
        statusCode: 500,
        loadTimeMs: Date.now() - pageStartTime,
        htmlSnapshot: "",
        violationsCount: { critical: 0, serious: 0, moderate: 0, minor: 0, total: 0 },
        score: 100
      });
    } finally {
      if (pageInstance) {
        try {
          await pageInstance.close();
        } catch {
        }
      }
    }
  }
  const durationSeconds = Number(((Date.now() - startTime) / 1e3).toFixed(1));
  const finalScoreResult = calculateAccessibilityScore(allViolations, Math.max(1, scannedPages.length));
  const manualReviewList = getManualReviewChecklist(wcagLevel, Math.max(1, scannedPages.length));
  return {
    id: "cli_" + Math.random().toString(36).substring(2, 11),
    userId: "cli_user",
    sourceUrl: url,
    normalizedUrl: rootUrl,
    status: "COMPLETED",
    crawlDepth: depth,
    wcagLevel,
    followSubdomains,
    summary: {
      pagesScanned: scannedPages.length,
      totalPagesDiscovered: discoveredUrls.size,
      totalIssues: allViolations.length,
      critical: finalScoreResult.criticalCount,
      serious: finalScoreResult.seriousCount,
      moderate: finalScoreResult.moderateCount,
      minor: finalScoreResult.minorCount,
      manualReview: manualReviewList.length,
      automatedPassedCount: totalAutomatedPassed,
      score: finalScoreResult.score,
      durationSeconds
    },
    principles: finalScoreResult.principles,
    pages: scannedPages,
    violations: allViolations,
    manualReviewItems: manualReviewList,
    startedAt: new Date(startTime).toISOString(),
    completedAt: (/* @__PURE__ */ new Date()).toISOString(),
    createdAt: new Date(startTime).toISOString()
  };
}

// src/lib/cli/terminal-ui.ts
import pc from "picocolors";
function renderBanner() {
  console.log(
    pc.cyan(
      pc.bold("\n\u{1F6E1}\uFE0F  ScanAble \u2014 Production WCAG 2.2 Auditor CLI")
    )
  );
  console.log(pc.dim("Automated DOM analysis \u2022 axe-core \u2022 Custom WCAG 2.2 rules \u2022 AI remediation\n"));
}
function renderScoreCard(scan) {
  const score = scan.summary.score;
  let scoreBadge = "";
  let statusText = "";
  if (score >= 85) {
    scoreBadge = pc.bgGreen(pc.black(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.green("High Conformance \u2014 Complies with core criteria");
  } else if (score >= 70) {
    scoreBadge = pc.bgYellow(pc.black(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.yellow("Moderate Conformance \u2014 Several remediation items required");
  } else {
    scoreBadge = pc.bgRed(pc.white(pc.bold(` SCORE: ${score} / 100 `)));
    statusText = pc.red("Critical Barriers Detected \u2014 Immediate remediation required");
  }
  console.log(`${scoreBadge}  ${statusText}`);
  console.log(pc.dim(`Target: ${scan.sourceUrl} | Standard: WCAG 2.2 ${scan.wcagLevel} | Duration: ${scan.summary.durationSeconds}s`));
  console.log(pc.dim("\u2500".repeat(70)));
}
function renderMetricsTable(scan) {
  const { critical, serious, moderate, minor, automatedPassedCount, manualReview, totalIssues } = scan.summary;
  console.log(pc.bold("\n\u{1F4CA} Audit Metrics Summary:"));
  console.log(`  ${pc.green("\u2714 Passed Automated Checks:")}   ${pc.bold(String(automatedPassedCount))}`);
  console.log(`  ${pc.yellow("\u26A0 Manual Review Required:")}    ${pc.bold(String(manualReview))}`);
  console.log(`  ${pc.red("\u{1F6A8} Critical Violations:")}       ${pc.bold(String(critical))}`);
  console.log(`  ${pc.magenta("\u26A0\uFE0F Serious Violations:")}        ${pc.bold(String(serious))}`);
  console.log(`  ${pc.yellow("\u26A1 Moderate Violations:")}       ${pc.bold(String(moderate))}`);
  console.log(`  ${pc.blue("\u2139 Minor Violations:")}          ${pc.bold(String(minor))}`);
  console.log(`  ${pc.dim("\u{1F4E6} Total Issue Count:")}          ${pc.bold(String(totalIssues))}`);
  console.log(pc.bold("\n\u{1F3DB}\uFE0F  WCAG 2.2 Principles Compliance:"));
  const p = scan.principles;
  const renderP = (name, pct) => {
    const col = pct >= 85 ? pc.green : pct >= 70 ? pc.yellow : pc.red;
    const barLength = Math.round(pct / 5);
    const bar = col("\u2588".repeat(barLength) + "\u2591".repeat(20 - barLength));
    console.log(`  ${name.padEnd(16)} [${bar}] ${col(pc.bold(`${pct}%`))}`);
  };
  renderP("Perceivable", p?.Perceivable?.percentage ?? 100);
  renderP("Operable", p?.Operable?.percentage ?? 100);
  renderP("Understandable", p?.Understandable?.percentage ?? 100);
  renderP("Robust", p?.Robust?.percentage ?? 100);
}
function renderIssues(scan, verbose = false) {
  const violations = scan.violations;
  if (violations.length === 0) {
    console.log(pc.green("\n\u{1F389} Outstanding! No automated WCAG violations detected."));
    return;
  }
  const displayCount = verbose ? violations.length : Math.min(5, violations.length);
  console.log(
    pc.bold(`
\u{1F6A8} Key Accessibility Violations (${displayCount} of ${violations.length}):`)
  );
  for (let i = 0; i < displayCount; i++) {
    const v = violations[i];
    const impactColor = v.impact === "critical" ? pc.red : v.impact === "serious" ? pc.magenta : v.impact === "moderate" ? pc.yellow : pc.blue;
    console.log(
      `
  ${pc.bold(`${i + 1}.`)} ${impactColor(pc.bold(`[${v.impact.toUpperCase()}]`))} ${pc.bold(v.wcagCriterion)} ${pc.dim(`(${v.ruleId})`)}`
    );
    console.log(`     ${pc.dim("Selector:")} ${pc.cyan(v.target || "body")}`);
    console.log(`     ${pc.dim("Issue:")}    ${v.description}`);
    if (v.html && verbose) {
      console.log(`     ${pc.dim("Snippet:")}  ${pc.gray(v.html.trim().substring(0, 160))}`);
    }
    if (v.correctedCode && verbose) {
      console.log(`     ${pc.green("Fix:")}      ${pc.green(v.correctedCode.trim().substring(0, 160))}`);
    }
  }
  if (!verbose && violations.length > 5) {
    console.log(
      pc.dim(`
  ... and ${violations.length - 5} more issues. Run with --verbose to view all.`)
    );
  }
}
function renderReportNotice(reportPath, format) {
  console.log(
    `
\u{1F4C4} ${pc.bold(`Report Generated:`)} ${pc.cyan(pc.underline(reportPath))} ${pc.dim(`(${format.toUpperCase()})`)}`
  );
}

// src/lib/cli/ci-exit.ts
import pc2 from "picocolors";
function evaluateCiExit(scan, threshold = 80, failOnCritical = true) {
  const score = scan.summary.score;
  const criticalCount = scan.summary.critical;
  if (failOnCritical && criticalCount > 0) {
    return {
      exitCode: 1,
      passed: false,
      reason: `CI/CD Failure: Detected ${criticalCount} critical WCAG accessibility violation(s).`
    };
  }
  if (score < threshold) {
    return {
      exitCode: 1,
      passed: false,
      reason: `CI/CD Failure: Accessibility score (${score}/100) is below required threshold (${threshold}/100).`
    };
  }
  return {
    exitCode: 0,
    passed: true,
    reason: `CI/CD Passed: Accessibility score (${score}/100) satisfies threshold (${threshold}/100).`
  };
}
function printCiVerdict(evaluation) {
  console.log(pc2.dim("\u2500".repeat(70)));
  if (evaluation.passed) {
    console.log(`
${pc2.bgGreen(pc2.black(pc2.bold(" \u2714 CI/CD PASS ")))}  ${pc2.green(evaluation.reason)}
`);
  } else {
    console.log(`
${pc2.bgRed(pc2.white(pc2.bold(" \u2716 CI/CD FAIL ")))}  ${pc2.red(evaluation.reason)}
`);
  }
}

// src/lib/export/export-service.ts
function escapeHtml(str) {
  if (str === null || str === void 0) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function generateCsvReport(scan) {
  const headers = [
    "Violation ID",
    "Page URL",
    "Rule ID",
    "WCAG Criterion",
    "Level",
    "Principle",
    "Impact",
    "Status",
    "Target Selector",
    "Description",
    "Why It Matters",
    "Failing HTML Snippet",
    "Recommended Remediation",
    "Verification Steps"
  ];
  const escapeCsv = (str = "") => {
    const clean = String(str || "").replace(/"/g, '""');
    return `"${clean}"`;
  };
  const rows = scan.violations.map((v, i) => [
    escapeCsv(v.id || `v-${i + 1}`),
    escapeCsv(v.pageUrl),
    escapeCsv(v.ruleId),
    escapeCsv(v.wcagCriterion),
    escapeCsv(v.wcagLevel),
    escapeCsv(v.principle),
    escapeCsv(v.impact),
    escapeCsv(v.status),
    escapeCsv(v.target || ""),
    escapeCsv(v.description),
    escapeCsv(v.whyItMatters || ""),
    escapeCsv(v.html || ""),
    escapeCsv(v.correctedCode || v.help || ""),
    escapeCsv(v.verification || "")
  ]);
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}
function generateHtmlPrintReport(scan) {
  const formattedDate = new Date(scan.createdAt || Date.now()).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const formattedTime = new Date(scan.createdAt || Date.now()).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
  const score = scan.summary?.score ?? 0;
  let scoreColor = "#10B981";
  let scoreLabel = "High Accessibility Conformance";
  let scoreDescription = "The evaluated pages exhibit strong adherence to WCAG 2.2 criteria with minimal critical barriers.";
  if (score < 70) {
    scoreColor = "#EF4444";
    scoreLabel = "Action Required (Critical Barriers Detected)";
    scoreDescription = "Significant accessibility violations found that severely impede assistive technology users. Immediate remediation required.";
  } else if (score < 85) {
    scoreColor = "#F59E0B";
    scoreLabel = "Moderate Conformance (Remediation Needed)";
    scoreDescription = "Several accessibility issues identified that impact user experience across assistive devices.";
  }
  const principlesList = ["Perceivable", "Operable", "Understandable", "Robust"];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WCAG 2.2 Accessibility Audit Report - ${escapeHtml(scan.sourceUrl)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 10mm 14mm 10mm;
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 8pt;
        color: #94A3B8;
      }
      @bottom-left {
        content: "ScanAble Enterprise WCAG 2.2 Audit";
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 8pt;
        color: #94A3B8;
      }
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      font-size: 9.5pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .no-print {
      display: none;
    }

    @media screen {
      body {
        max-width: 900px;
        margin: 30px auto;
        padding: 40px;
        background: #F8FAFC;
        box-shadow: 0 4px 25px rgba(0,0,0,0.08);
        border-radius: 12px;
      }
      .no-print {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-bottom: 24px;
        padding-bottom: 16px;
        border-bottom: 1px solid #E2E8F0;
      }
      .btn-action {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 600;
        border-radius: 8px;
        cursor: pointer;
        text-decoration: none;
        border: 1px solid #CBD5E1;
        background: #FFFFFF;
        color: #1E293B;
      }
      .btn-primary {
        background: #0284C7;
        color: #FFFFFF;
        border-color: #0284C7;
      }
    }

    /* Executive Header */
    .header-bar {
      border-bottom: 2.5px solid #0284C7;
      padding-bottom: 16px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }

    .brand-logo {
      font-size: 22pt;
      font-weight: 900;
      color: #0284C7;
      letter-spacing: -0.8px;
      margin: 0;
      line-height: 1.1;
    }

    .brand-logo span {
      color: #0284C7;
    }

    .doc-subtitle {
      font-size: 13pt;
      font-weight: 700;
      color: #0F172A;
      margin: 4px 0 2px 0;
    }

    .target-url {
      font-size: 9.5pt;
      color: #475569;
      margin-top: 4px;
      word-break: break-all;
    }

    .meta-box {
      text-align: right;
      font-size: 8.5pt;
      color: #64748B;
      line-height: 1.4;
    }

    .level-badge {
      display: inline-block;
      background: #0284C7;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 8pt;
      padding: 4px 10px;
      border-radius: 4px;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
      text-transform: uppercase;
    }

    /* Executive Summary Hero */
    .executive-card {
      background: #0F172A;
      color: #FFFFFF;
      border-radius: 8px;
      padding: 18px 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .score-circle {
      text-align: right;
      flex-shrink: 0;
      margin-left: 20px;
    }

    .score-num {
      font-size: 38pt;
      font-weight: 900;
      color: #38BDF8;
      line-height: 1;
    }

    .score-max {
      font-size: 12pt;
      color: #94A3B8;
      font-weight: 700;
    }

    /* 4-Metric Grid */
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 22px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .metric-card {
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      background: #F8FAFC;
    }

    .metric-label {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748B;
    }

    .metric-val {
      font-size: 20pt;
      font-weight: 800;
      margin-top: 3px;
      line-height: 1.1;
    }

    .c-crit { color: #DC2626; border-left: 3.5px solid #DC2626; }
    .c-ser { color: #EA580C; border-left: 3.5px solid #EA580C; }
    .c-mod { color: #D97706; border-left: 3.5px solid #D97706; }
    .c-min { color: #2563EB; border-left: 3.5px solid #2563EB; }

    /* Section Headings */
    .section-title {
      font-size: 11.5pt;
      font-weight: 800;
      color: #0F172A;
      margin: 24px 0 10px 0;
      padding-bottom: 5px;
      border-bottom: 1.5px solid #E2E8F0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      page-break-after: avoid;
      break-after: avoid;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
      font-size: 8.5pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    th, td {
      border: 1px solid #CBD5E1;
      padding: 8px 10px;
      text-align: left;
    }

    th {
      background: #F1F5F9;
      font-weight: 700;
      color: #334155;
    }

    .progress-bar-container {
      background: #E2E8F0;
      height: 8px;
      border-radius: 4px;
      overflow: hidden;
      margin-top: 4px;
      width: 100%;
    }

    .progress-bar-fill {
      height: 100%;
      background: #0284C7;
      border-radius: 4px;
    }

    /* Violation Cards */
    .violation-card {
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 12px;
      background: #FFFFFF;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .v-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    .v-title {
      font-weight: 700;
      font-size: 9.5pt;
      color: #0F172A;
    }

    .badge {
      display: inline-block;
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      padding: 2px 6px;
      border-radius: 4px;
    }

    .badge-critical { background: #FEE2E2; color: #991B1B; border: 1px solid #F87171; }
    .badge-serious { background: #FFEDD5; color: #9A3412; border: 1px solid #FB923C; }
    .badge-moderate { background: #FEF3C7; color: #92400E; border: 1px solid #FCD34D; }
    .badge-minor { background: #DBEAFE; color: #1E40AF; border: 1px solid #93C5FD; }

    .code-box {
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 8pt;
      background: #0F172A;
      color: #E2E8F0;
      padding: 8px 10px;
      border-radius: 4px;
      margin: 4px 0 8px 0;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .code-fix-box {
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 8pt;
      background: #F0FDF4;
      color: #166534;
      border: 1px solid #BBF7D0;
      padding: 8px 10px;
      border-radius: 4px;
      margin: 4px 0 8px 0;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .manual-card {
      border: 1px solid #E2E8F0;
      border-left: 3.5px solid #8B5CF6;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #FFFFFF;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .footer-signoff {
      margin-top: 32px;
      padding-top: 14px;
      border-top: 1.5px solid #CBD5E1;
      font-size: 7.5pt;
      color: #64748B;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .footer-grid {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 20px;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" class="btn-action btn-primary">
      \u{1F5A8}\uFE0F Print / Save as PDF
    </button>
    <button onclick="window.close()" class="btn-action">
      \u2715 Close
    </button>
  </div>

  <!-- Header -->
  <div class="header-bar">
    <div>
      <div class="brand-logo">Scan<span>Able</span></div>
      <div class="doc-subtitle">WCAG 2.2 Accessibility Conformance Audit</div>
      <div class="target-url">Target URL: <strong>${escapeHtml(scan.sourceUrl)}</strong></div>
    </div>
    <div class="meta-box">
      <div class="level-badge">WCAG 2.2 CONFORMANCE: LEVEL ${escapeHtml(scan.wcagLevel)}</div>
      <div>Audit Date: <strong>${formattedDate}</strong></div>
      <div>Time: <strong>${formattedTime}</strong></div>
      <div>Duration: <strong>${scan.summary?.durationSeconds ?? 0}s</strong></div>
      <div>Pages Evaluated: <strong>${scan.summary?.pagesScanned ?? scan.pages?.length ?? 1}</strong></div>
    </div>
  </div>

  <!-- Executive Summary Card -->
  <div class="executive-card">
    <div style="flex: 1;">
      <div style="font-size: 8pt; text-transform: uppercase; letter-spacing: 1px; color: #94A3B8; font-weight: 700;">Executive Conformance Summary</div>
      <div style="font-size: 13.5pt; font-weight: 800; margin-top: 4px; color: #FFFFFF;">
        ${scoreLabel}
      </div>
      <div style="font-size: 8.5pt; color: #CBD5E1; margin-top: 4px; line-height: 1.4;">
        ${scoreDescription}
      </div>
      <div style="font-size: 8pt; color: #94A3B8; margin-top: 8px;">
        Evaluated <strong>${scan.summary?.automatedPassedCount ?? 0}</strong> automated passing checks and <strong>${scan.summary?.totalIssues ?? scan.violations.length}</strong> violations.
      </div>
    </div>
    <div class="score-circle">
      <div class="score-num" style="color: ${scoreColor};">${score}</div>
      <div class="score-max">/ 100 SCORE</div>
    </div>
  </div>

  <!-- 4 Severity Metric Cards -->
  <div class="metric-grid">
    <div class="metric-card c-crit">
      <div class="metric-label">Critical Issues</div>
      <div class="metric-val">${String(scan.summary?.critical ?? 0).padStart(2, "0")}</div>
    </div>
    <div class="metric-card c-ser">
      <div class="metric-label">Serious Issues</div>
      <div class="metric-val">${String(scan.summary?.serious ?? 0).padStart(2, "0")}</div>
    </div>
    <div class="metric-card c-mod">
      <div class="metric-label">Moderate Issues</div>
      <div class="metric-val">${String(scan.summary?.moderate ?? 0).padStart(2, "0")}</div>
    </div>
    <div class="metric-card c-min">
      <div class="metric-label">Minor Issues</div>
      <div class="metric-val">${String(scan.summary?.minor ?? 0).padStart(2, "0")}</div>
    </div>
  </div>

  <!-- Section 1: WCAG 2.2 Principles Breakdown -->
  <div class="section-title">1. WCAG 2.2 Principle Breakdown</div>
  <table>
    <thead>
      <tr>
        <th style="width: 28%;">Principle</th>
        <th style="width: 25%;">Compliance Score</th>
        <th style="width: 15%;">Passed Checks</th>
        <th style="width: 15%;">Failed Checks</th>
        <th style="width: 17%;">Manual Review Items</th>
      </tr>
    </thead>
    <tbody>
      ${principlesList.map((pName) => {
    const pData = scan.principles?.[pName] || {
      percentage: 100,
      passed: 0,
      failed: 0,
      manualReview: 0
    };
    return `
          <tr>
            <td><strong>${escapeHtml(pName)}</strong></td>
            <td>
              <strong>${pData.percentage}%</strong>
              <div class="progress-bar-container">
                <div class="progress-bar-fill" style="width: ${pData.percentage}%;"></div>
              </div>
            </td>
            <td><span style="color: #16A34A; font-weight: 700;">${pData.passed}</span></td>
            <td><span style="color: ${pData.failed > 0 ? "#DC2626" : "#64748B"}; font-weight: 700;">${pData.failed}</span></td>
            <td>${pData.manualReview} items</td>
          </tr>
        `;
  }).join("")}
    </tbody>
  </table>

  <!-- Section 2: Scanned Pages Inventory -->
  <div class="section-title">2. Scanned Pages Inventory (${scan.pages?.length ?? 1})</div>
  <table>
    <thead>
      <tr>
        <th style="width: 5%;">#</th>
        <th style="width: 50%;">Page Title & Target URL</th>
        <th style="width: 12%;">HTTP Status</th>
        <th style="width: 13%;">Load Time</th>
        <th style="width: 10%;">Issues</th>
        <th style="width: 10%;">Score</th>
      </tr>
    </thead>
    <tbody>
      ${(scan.pages && scan.pages.length > 0 ? scan.pages : [{
    title: scan.sourceUrl,
    url: scan.sourceUrl,
    statusCode: 200,
    loadTimeMs: 350,
    violationsCount: { total: scan.violations.length },
    score: scan.summary?.score ?? score
  }]).map((p, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>
            <strong>${escapeHtml(p.title || "Audited Page")}</strong><br/>
            <span style="font-size: 7.5pt; color: #64748B;">${escapeHtml(p.url)}</span>
          </td>
          <td><span style="color: ${p.statusCode === 200 ? "#16A34A" : "#DC2626"}; font-weight: 700;">${p.statusCode || 200}</span></td>
          <td>${p.loadTimeMs || 0}ms</td>
          <td><strong style="color: ${(p.violationsCount?.total || 0) > 0 ? "#DC2626" : "#16A34A"};">${p.violationsCount?.total || 0}</strong></td>
          <td><strong>${p.score ?? score}/100</strong></td>
        </tr>
      `).join("")}
    </tbody>
  </table>

  <!-- Section 3: Detailed Violations & Code Remediations -->
  <div class="section-title">3. Detailed Violations & Code Remediations (${scan.violations.length})</div>
  ${scan.violations.length === 0 ? `
    <div style="padding: 16px; background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 6px; color: #166534; font-size: 8.5pt; margin-bottom: 16px;">
      \u2713 <strong>Zero Automated Violations Found:</strong> All automated test suites passed according to WCAG 2.2 Level ${escapeHtml(scan.wcagLevel)} specifications.
    </div>
  ` : scan.violations.map((v, i) => `
    <div class="violation-card">
      <div class="v-header">
        <div class="v-title">#${i + 1}. ${escapeHtml(v.wcagCriterion)} <span style="font-size: 8pt; color: #64748B; font-weight: 400;">(${escapeHtml(v.ruleId)})</span></div>
        <span class="badge badge-${v.impact}">${escapeHtml(v.impact)} \u2022 Level ${escapeHtml(v.wcagLevel)} \u2022 ${escapeHtml(v.principle)}</span>
      </div>

      <div style="font-size: 8.5pt; color: #1E293B; margin-bottom: 5px;">
        <strong>Issue:</strong> ${escapeHtml(v.description)}
      </div>

      <div style="font-size: 8pt; color: #64748B; margin-bottom: 6px;">
        <strong>Target Page:</strong> ${escapeHtml(v.pageUrl)}<br/>
        <strong>DOM Selector:</strong> <code>${escapeHtml(v.target || "body")}</code>
      </div>

      ${v.whyItMatters ? `
        <div style="font-size: 8pt; color: #334155; margin-bottom: 6px; background: #F8FAFC; padding: 6px 8px; border-left: 2.5px solid #0284C7; border-radius: 2px;">
          <strong>Why It Matters for Assistive Users:</strong> ${escapeHtml(v.whyItMatters)}
        </div>
      ` : ""}

      ${v.html ? `
        <div style="font-size: 7.5pt; color: #64748B; font-weight: 700;">Non-compliant Code Snippet:</div>
        <div class="code-box">${escapeHtml(v.html)}</div>
      ` : ""}

      ${v.correctedCode ? `
        <div style="font-size: 7.5pt; color: #166534; font-weight: 700;">Recommended Remediation / Accessible Replacement:</div>
        <div class="code-fix-box">${escapeHtml(v.correctedCode)}</div>
      ` : ""}

      ${v.verification ? `
        <div style="font-size: 7.5pt; color: #475569; margin-top: 4px;">
          <strong>Conformance Verification:</strong> ${escapeHtml(v.verification)}
        </div>
      ` : ""}
    </div>
  `).join("")}

  <!-- Section 4: Manual Review Checklist -->
  <div class="section-title">4. WCAG 2.2 Manual Verification Required Checklist (${scan.manualReviewItems?.length ?? 0})</div>
  <p style="font-size: 8pt; color: #64748B; margin-bottom: 10px;">
    Automated scanners reliably test 30-40% of WCAG criteria. The following subjective and cognitive criteria require human verification by certified accessibility specialists:
  </p>
  ${(scan.manualReviewItems || []).map((item, idx) => `
    <div class="manual-card">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <strong style="font-size: 9pt;">[ ] #${idx + 1}. ${escapeHtml(item.criterion)} \u2014 ${escapeHtml(item.title)}</strong>
        <span class="badge" style="background: #F3E8FF; color: #6B21A8; border: 1px solid #D8B4FE;">Level ${escapeHtml(item.level)} \u2022 Human Audit</span>
      </div>
      <div style="font-size: 8pt; color: #334155; margin-top: 4px;">
        <strong>Audit Rationale:</strong> ${escapeHtml(item.whyManual)}
      </div>
      ${item.verificationSteps && item.verificationSteps.length > 0 ? `
        <div style="margin-top: 4px;">
          <strong style="font-size: 7.5pt; color: #475569;">Testing Verification Steps:</strong>
          <ul style="margin: 3px 0 0 16px; padding: 0; font-size: 7.5pt; color: #475569;">
            ${item.verificationSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}
          </ul>
        </div>
      ` : ""}
    </div>
  `).join("")}

  <!-- Footer & Sign-off -->
  <div class="footer-signoff">
    <div class="footer-grid">
      <div>
        <strong>Methodology & Conformance Statement:</strong><br/>
        This audit was performed in accordance with W3C Web Content Accessibility Guidelines (WCAG) 2.2 specifications at Level ${escapeHtml(scan.wcagLevel)}. Automated rules were evaluated using axe-core and custom WCAG 2.2 AST heuristics across real browser DOM environments. Complete digital accessibility conformance requires resolving the automated violations and completing the human verification checklist above.
      </div>
      <div style="text-align: right;">
        <strong>ScanAble Platform v2.2</strong><br/>
        Report ID: <code>${escapeHtml(scan.id)}</code><br/>
        Conformance: WCAG 2.2 Level ${escapeHtml(scan.wcagLevel)}
      </div>
    </div>
  </div>

  <script>
    if (window.location.search.includes('print=true')) {
      window.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => window.print(), 300);
      });
    }
  </script>
</body>
</html>`;
}
async function exportScanToPdfBuffer(scan) {
  const html = generateHtmlPrintReport(scan);
  const browser = await getBrowserInstance();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });
    await page.setContent(html, {
      waitUntil: "load",
      timeout: 3e4
    });
    await new Promise((r) => setTimeout(r, 400));
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "12mm",
        bottom: "14mm",
        left: "10mm",
        right: "10mm"
      },
      preferCSSPageSize: true
    });
    return Buffer.from(pdfBuffer);
  } finally {
    try {
      await page.close();
    } catch {
    }
  }
}

// src/lib/telegram/code-exporter.ts
function escapeHtml2(str) {
  if (str === null || str === void 0) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function generateRemediationHtmlFile(scan) {
  const host = (scan.sourceUrl || "Site").replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  const violationsWithFixes = scan.violations.filter(
    (v) => v.correctedCode || v.html
  );
  const issueCardsHtml = violationsWithFixes.map((v, idx) => {
    const impactColors = {
      critical: { bg: "#FEF2F2", text: "#991B1B", border: "#FCA5A5" },
      serious: { bg: "#FFF7ED", text: "#9A3412", border: "#FDBA74" },
      moderate: { bg: "#FFFBEB", text: "#92400E", border: "#FCD34D" },
      minor: { bg: "#EFF6FF", text: "#1E40AF", border: "#93C5FD" }
    };
    const color = impactColors[v.impact] || impactColors.moderate;
    return `
      <section class="violation-card">
        <header class="card-header">
          <div class="card-title-group">
            <span class="badge" style="background:${color.bg};color:${color.text};border-color:${color.border};">
              ${escapeHtml2(v.impact.toUpperCase())}
            </span>
            <span class="badge badge-subtle">
              ${escapeHtml2(v.wcagLevel)}
            </span>
            <h3 class="criterion-name">${idx + 1}. ${escapeHtml2(v.wcagCriterion)}</h3>
          </div>
          <span class="rule-id font-mono">${escapeHtml2(v.ruleId)}</span>
        </header>

        <p class="description">${escapeHtml2(v.description)}</p>

        <div class="meta-row font-mono">
          <div><span class="meta-label">Target Selector:</span> <code>${escapeHtml2(v.target || "body")}</code></div>
          <div><span class="meta-label">Page:</span> <a href="${escapeHtml2(v.pageUrl)}" target="_blank">${escapeHtml2(v.pageUrl)}</a></div>
        </div>

        ${v.html ? `
        <div class="code-box failing-code">
          <div class="code-header">
            <span class="code-label">\u274C Problematic Detected HTML</span>
          </div>
          <pre><code>${escapeHtml2(v.html)}</code></pre>
        </div>` : ""}

        ${v.correctedCode ? `
        <div class="code-box fixed-code">
          <div class="code-header">
            <span class="code-label">\u2705 WCAG 2.2 Conforming Remediation (Copy & Apply)</span>
            <button class="copy-btn" onclick="navigator.clipboard.writeText(this.closest('.code-box').querySelector('code').innerText);this.innerText='Copied!';setTimeout(()=>this.innerText='Copy Fix',2000)">Copy Fix</button>
          </div>
          <pre><code>${escapeHtml2(v.correctedCode)}</code></pre>
        </div>` : ""}

        ${v.whyItMatters ? `
        <div class="explanation-box">
          <strong>\u{1F4A1} Why this matters to users:</strong>
          <p>${escapeHtml2(v.whyItMatters)}</p>
        </div>` : ""}

        ${v.verification ? `
        <div class="verification-box">
          <strong>\u{1F50D} How to verify:</strong>
          <p>${escapeHtml2(v.verification)}</p>
        </div>` : ""}
      </section>
      `;
  }).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WCAG 2.2 Remediation Code - ${escapeHtml2(host)}</title>
  <style>
    :root {
      --bg: #F8FAFC;
      --card-bg: #FFFFFF;
      --text: #0F172A;
      --text-muted: #64748B;
      --border: #E2E8F0;
      --primary: #0F172A;
      --emerald: #059669;
      --rose: #DC2626;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 32px 16px;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
    }
    .header-panel {
      background: #0F172A;
      color: #FFFFFF;
      padding: 32px;
      border-radius: 12px;
      margin-bottom: 24px;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.1);
    }
    .header-panel h1 {
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .header-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 13px;
      color: #94A3B8;
      margin-top: 12px;
    }
    .stat-badge {
      background: rgba(255, 255, 255, 0.1);
      padding: 4px 10px;
      border-radius: 6px;
    }
    .violation-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 24px;
      margin-bottom: 20px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .card-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .criterion-name {
      font-size: 16px;
      font-weight: 700;
      color: var(--text);
    }
    .rule-id {
      font-size: 12px;
      color: var(--text-muted);
      background: #F1F5F9;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .badge {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid;
    }
    .badge-subtle {
      background: #F1F5F9;
      color: #334155;
      border-color: #CBD5E1;
    }
    .description {
      font-size: 14px;
      color: #334155;
      margin-bottom: 12px;
    }
    .meta-row {
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 16px;
      background: #F8FAFC;
      padding: 8px 12px;
      border-radius: 6px;
    }
    .meta-row code {
      color: #0F172A;
      font-weight: 600;
    }
    .meta-row a {
      color: #2563EB;
      text-decoration: none;
    }
    .code-box {
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
    }
    .failing-code {
      border: 1px solid #FECACA;
      background: #FEF2F2;
    }
    .failing-code .code-header {
      background: #FEE2E2;
      color: #991B1B;
    }
    .fixed-code {
      border: 1px solid #A7F3D0;
      background: #ECFDF5;
    }
    .fixed-code .code-header {
      background: #D1FAE5;
      color: #065F46;
    }
    .code-header {
      padding: 8px 12px;
      font-weight: 600;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .copy-btn {
      background: #059669;
      color: #FFFFFF;
      border: none;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .copy-btn:hover { background: #047857; }
    pre {
      padding: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .explanation-box, .verification-box {
      font-size: 13px;
      border-radius: 6px;
      padding: 10px 14px;
      margin-top: 10px;
    }
    .explanation-box {
      background: #EFF6FF;
      color: #1E40AF;
      border: 1px solid #DBEAFE;
    }
    .verification-box {
      background: #F1F5F9;
      color: #334155;
      border: 1px solid #E2E8F0;
    }
    .font-mono { font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header-panel">
      <h1>\u{1F6E0}\uFE0F WCAG 2.2 Accessibility Remediation Code Guide</h1>
      <p>Target: <strong>${escapeHtml2(scan.sourceUrl)}</strong></p>
      <div class="header-meta">
        <span class="stat-badge">Compliance Score: <strong>${scan.summary?.score ?? 0}/100</strong></span>
        <span class="stat-badge">Standard: <strong>WCAG 2.2 ${escapeHtml2(scan.wcagLevel)}</strong></span>
        <span class="stat-badge">Actionable Fixes: <strong>${violationsWithFixes.length}</strong></span>
        <span class="stat-badge">Date: ${new Date(scan.createdAt).toLocaleDateString()}</span>
      </div>
    </div>

    ${issueCardsHtml}
  </div>
</body>
</html>`;
}

// src/cli/index.ts
var program = new Command();
program.name("scanable").description("Production-grade WCAG 2.2 Website Accessibility Auditor CLI").version("1.0.0").argument("<url>", "Target website URL to audit (e.g. https://example.com)").option("-l, --level <level>", "Target WCAG conformance level (A, AA, AAA)", "AA").option("-t, --threshold <number>", "Minimum compliance score threshold for CI/CD (0-100)", "80").option("-d, --depth <number>", "Crawl depth for link traversal (1-50)", "1").option("-m, --max-pages <number>", "Maximum pages to audit (1-100)", "1").option("--subdomains", "Follow subdomains during crawl", false).option("--no-ai", "Disable AI remediation generation").option("-j, --json", "Output machine-readable JSON to stdout", false).option("-v, --verbose", "Show full DOM snippets and remediation details", false).option("-r, --report <format>", "Generate export report file (pdf, html, csv)").option("-o, --output <path>", "Custom output path for report or JSON file").option("--no-fail-on-critical", "Do not fail CI/CD build exclusively for critical violations", false).action(async (targetUrl, options) => {
  const isJson = Boolean(options.json);
  const wcagLevel = options.level?.toUpperCase() || "AA";
  const threshold = parseInt(options.threshold, 10) || 80;
  const depth = parseInt(options.depth, 10) || 1;
  const maxPages = parseInt(options.maxPages, 10) || 1;
  const followSubdomains = Boolean(options.subdomains);
  const aiEnabled = options.ai !== false;
  const verbose = Boolean(options.verbose);
  const failOnCritical = options.failOnCritical !== false;
  let spinner = null;
  if (!isJson && process.stdout.isTTY) {
    spinner = ora({
      text: pc3.cyan("Initializing Chromium sandbox & verifying URL..."),
      color: "cyan"
    }).start();
  }
  try {
    const scanResult = await auditUrlCore({
      url: targetUrl,
      wcagLevel,
      depth,
      maxPages,
      followSubdomains,
      aiEnabled,
      onProgress: (p) => {
        if (spinner) {
          spinner.text = pc3.cyan(`[${p.phase}] ${p.message}`);
        }
      }
    });
    if (spinner) {
      spinner.succeed(pc3.green(`WCAG 2.2 audit completed in ${scanResult.summary.durationSeconds}s`));
    }
    if (isJson) {
      const jsonString = JSON.stringify(scanResult, null, 2);
      if (options.output) {
        const resolvedPath = path.resolve(process.cwd(), options.output);
        fs2.writeFileSync(resolvedPath, jsonString, "utf-8");
      } else {
        console.log(jsonString);
      }
      const evaluation2 = evaluateCiExit(scanResult, threshold, failOnCritical);
      await closeBrowserInstance();
      process.exit(evaluation2.exitCode);
    }
    renderBanner();
    renderScoreCard(scanResult);
    renderMetricsTable(scanResult);
    renderIssues(scanResult, verbose);
    if (options.report) {
      const reportFormat = String(options.report).toLowerCase();
      const hostSlug = scanResult.normalizedUrl.replace(/^https?:\/\//i, "").replace(/[^a-zA-Z0-9.-]/g, "_").substring(0, 30);
      let defaultFileName = `wcag22-${hostSlug}.${reportFormat}`;
      let finalPath = options.output ? path.resolve(process.cwd(), options.output) : path.resolve(process.cwd(), defaultFileName);
      if (reportFormat === "pdf") {
        const pdfBuffer = await exportScanToPdfBuffer(scanResult);
        fs2.writeFileSync(finalPath, pdfBuffer);
        renderReportNotice(finalPath, "pdf");
      } else if (reportFormat === "html") {
        const htmlContent = generateRemediationHtmlFile(scanResult);
        fs2.writeFileSync(finalPath, htmlContent, "utf-8");
        renderReportNotice(finalPath, "html");
      } else if (reportFormat === "csv") {
        const csvContent = generateCsvReport(scanResult);
        fs2.writeFileSync(finalPath, csvContent, "utf-8");
        renderReportNotice(finalPath, "csv");
      } else {
        console.warn(pc3.yellow(`\u26A0\uFE0F Unsupported report format: ${reportFormat}. Supported: pdf, html, csv.`));
      }
    }
    const evaluation = evaluateCiExit(scanResult, threshold, failOnCritical);
    printCiVerdict(evaluation);
    await closeBrowserInstance();
    process.exit(evaluation.exitCode);
  } catch (err) {
    if (spinner) {
      spinner.fail(pc3.red(`Audit aborted: ${err.message}`));
    } else if (!isJson) {
      console.error(pc3.red(`
\u2716 Execution Error: ${err.message}
`));
    } else {
      console.error(JSON.stringify({ error: err.message }));
    }
    await closeBrowserInstance();
    process.exit(2);
  }
});
program.parse(process.argv);
