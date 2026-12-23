import { count, date, el, loadStatus, size } from "./data.js";

const name = (project) => project.charAt(0).toUpperCase() + project.slice(1);

function start({ updated_at, collection, by_project, recent_additions }) {
  const total = (label, value) => el("div", {}, el("dt", {}, label), el("dd", {}, value));
  document.querySelector("#totals").append(
    total("torrents", collection.total_torrents.toLocaleString("en")),
    total("in total", size(collection.total_size_bytes)),
    total("with enough seeders", collection.healthy_torrents.toLocaleString("en")));
  document.querySelector("#projects").append(...Object.entries(by_project).map(([project, p]) => el("tr", {},
    el("td", {}, name(project)),
    el("td", { class: "num" }, p.torrents.toLocaleString("en")),
    el("td", { class: "num" }, p.healthy.toLocaleString("en")))));
  document.querySelector("#recent").append(...recent_additions.map((t) => el("li", {}, `${t.id}, ${date(t.created_at)}`)));
  document.querySelector("#updated").textContent = `These numbers cover ${count(Object.keys(by_project).length, "project")} and were last updated on ${date(updated_at)}.`;
  document.querySelector("#none").hidden = true;
  document.querySelector("#numbers").hidden = false;
}

try {
  const status = await loadStatus();
  if (status?.collection.total_torrents) start(status);
} catch {
  document.querySelector("#none").hidden = true;
  document.querySelector("#failed").hidden = false;
}
