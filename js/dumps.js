import { count, date, el, link, loadManifest, size } from "./data.js";

const KINDS = {
  legacy: "SQL and XML dumps",
  xml_current: "Content exports, current versions",
  xml_history: "Content exports, full history",
  zim: "Kiwix ZIM",
  other: "Other datasets",
};
const PAGE = 50;

const list = document.querySelector("#torrent-list");
const search = document.querySelector("#search");
const kind = document.querySelector("#kind");
const more = document.querySelector("#more");
const found = document.querySelector("#found");

let torrents = [];
let shown = PAGE;

function seeders(t) {
  return t.seeder_count == null ? "seeders not checked yet" : count(t.seeder_count, "seeder");
}

function fileTable(files) {
  const rows = files.map((f) => el("tr", {},
    el("td", {}, link(f.filename, f.ia_url) ?? f.filename),
    el("td", { class: "num" }, size(f.size_bytes)),
    el("td", {}, link("Original", f.wikimedia_source_url)),
  ));
  return el("div", { class: "scroll" },
    el("table", { class: "plain files" },
      el("thead", {}, el("tr", {}, el("th", {}, "File on Internet Archive"), el("th", { class: "num" }, "Size"), el("th", {}, "At Wikimedia"))),
      el("tbody", {}, ...rows)));
}

function entry(t) {
  const files = el("details", {}, el("summary", {}, count(t.files.length, "file")));
  // Some torrents have thousands of files, so the table waits until it's asked for.
  files.addEventListener("toggle", () => files.append(fileTable(t.files)), { once: true });
  return el("li", {},
    el("h3", {}, t.name.replace(/^WikiSeed — /, "")),
    el("p", { class: "facts" }, [size(t.total_size_bytes), seeders(t), `added ${date(t.created_at)}`].join(", ")),
    el("p", { class: "links" },
      link("Magnet link", t.magnet, "magnet:"),
      link("Torrent file", t.torrent_url),
      link("Academic Torrents", t.academic_torrents_url)),
    files);
}

function show() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = torrents.filter((t) => (!kind.value || t.source_type === kind.value) && words.every((w) => t.haystack.includes(w)));
  list.replaceChildren(...hits.slice(0, shown).map(entry));
  found.textContent = hits.length ? count(hits.length, "torrent") : "No torrents match your search.";
  more.hidden = hits.length <= shown;
}

function start(manifest) {
  torrents = manifest.torrents;
  for (const t of torrents) {
    const about = new Set([t.name, t.id, t.project, t.period]);
    for (const f of t.files) about.add(f.wiki).add(f.language);
    t.haystack = [...about].filter(Boolean).join(" ").toLowerCase();
  }
  const present = new Set(torrents.map((t) => t.source_type));
  for (const [value, label] of Object.entries(KINDS)) {
    if (present.has(value)) kind.append(el("option", { value }, label));
  }
  const again = () => { shown = PAGE; show(); };
  search.addEventListener("input", again);
  kind.addEventListener("change", again);
  more.addEventListener("click", () => { shown += PAGE; show(); });
  show();
  document.querySelector("#none").hidden = true;
  document.querySelector("#torrents-found").hidden = false;
}

try {
  const manifest = await loadManifest();
  if (manifest?.torrents.length) start(manifest);
} catch {
  document.querySelector("#none").hidden = true;
  document.querySelector("#failed").hidden = false;
}
