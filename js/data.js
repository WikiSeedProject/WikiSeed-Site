// Loads what WikiSeed's server publishes.
//
// Each file is tried on the CDN first. The manifest also has a copy on GitHub,
// which tells "nothing published yet" (404) from "can't be reached".
const CDN = "https://cdn.wikiseed.app";
const GITHUB = "https://raw.githubusercontent.com/WikiSeedProject/wikiseed-manifest/main";

export const MANIFEST_URL = `${CDN}/manifest/latest.json`;
export const STATUS_URL = `${CDN}/status/public.json`;

// The parsed file, or null if none was published. Throws if no address answers.
export async function load(addresses) {
  let answered = false;
  for (const url of addresses) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (r.status === 404) answered = true;
    } catch {
      // Unreachable, or not JSON. Try the next one.
    }
  }
  if (answered) return null;
  throw new Error("no address answered");
}

export const loadManifest = () => load([MANIFEST_URL, `${GITHUB}/manifest/latest.json`]);

export async function loadStatus() {
  try {
    const status = await load([STATUS_URL]);
    if (status) return status;
  } catch {
    // Fall through: the same numbers can be worked out from the manifest.
  }
  const manifest = await loadManifest();
  return manifest && summarise(manifest);
}

function summarise({ generated_at, torrents }) {
  const by_project = {};
  for (const t of torrents) {
    const p = by_project[t.project] ??= { torrents: 0, healthy: 0 };
    p.torrents++;
    if (t.health_status === "healthy") p.healthy++;
  }
  return {
    updated_at: generated_at,
    collection: {
      total_torrents: torrents.length,
      healthy_torrents: torrents.filter((t) => t.health_status === "healthy").length,
      total_size_bytes: torrents.reduce((sum, t) => sum + (t.total_size_bytes ?? 0), 0),
    },
    by_project,
    recent_additions: torrents.slice(0, 10),    // newest first
  };
}

// ----- showing it -----

// Text always goes in as text, never as HTML.
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children.filter((c) => c != null));
  return node;
}

// Null unless it's an address of the expected kind.
export function link(text, url, protocol = "https:") {
  try {
    if (new URL(url).protocol !== protocol) return null;
  } catch {
    return null;
  }
  return el("a", { href: url }, text);
}

export function size(bytes) {
  if (bytes == null) return "size unknown";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  while (bytes >= 999.5 && i < units.length - 1) {
    bytes /= 1000;
    i++;
  }
  return `${bytes.toLocaleString("en", { maximumFractionDigits: i > 1 && bytes < 100 ? 1 : 0 })} ${units[i]}`;
}

export const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export function date(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "unknown" : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
