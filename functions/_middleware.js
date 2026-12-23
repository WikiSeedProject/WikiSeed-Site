// Serves every page as Markdown too, for AI agents and other programs.
//
// They can send "Accept: text/markdown", or add index.md to the address. Browsers
// get the HTML as before. The Markdown is made from the HTML on each request, so
// there is nothing to keep in step.
import { count, date, load, MANIFEST_URL, size, STATUS_URL } from "../js/data.js";

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const asked = /(^|\/)index\.md$/.test(url.pathname);
  if (asked) url.pathname = url.pathname.slice(0, -"index.md".length);

  if (!["GET", "HEAD"].includes(request.method) || !(asked || prefersMarkdown(request.headers.get("Accept")))) {
    return describe(await next(), url);
  }

  const page = await env.ASSETS.fetch(new Request(url, { redirect: "manual" }));
  if (!isHTML(page)) return asked ? page : next();
  const markdown = await toMarkdown(page, url, await liveState(url));
  const headers = {
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Link": `<${url.origin}${url.pathname}>; rel="canonical", </llms.txt>; rel="describedby"; type="text/plain"`,
    "Vary": "Accept",
    "X-Content-Type-Options": "nosniff",
  };
  return new Response(request.method === "HEAD" ? null : markdown, { status: page.status, headers });
}

const isHTML = (response) => (response.headers.get("Content-Type") ?? "").startsWith("text/html");

// Points programs that got the HTML to the Markdown.
function describe(response, url) {
  if (!isHTML(response)) return response;
  const out = new Response(response.body, response);
  out.headers.append("Vary", "Accept");
  out.headers.append("Link", `</llms.txt>; rel="describedby"; type="text/plain"`);
  if (response.ok && url.pathname.endsWith("/")) {
    out.headers.append("Link", `<${url.pathname}index.md>; rel="alternate"; type="text/markdown"`);
  }
  return out;
}

// Only if Markdown is named and nothing is preferred to it. No browser names it.
export function prefersMarkdown(accept) {
  const weights = {};
  for (const part of (accept ?? "").toLowerCase().split(",")) {
    const [type, ...parameters] = part.split(";").map((s) => s.trim());
    const q = parameters.find((p) => p.startsWith("q="));
    weights[type] = q ? Number(q.slice(2)) || 0 : 1;
  }
  const markdown = weights["text/markdown"] ?? 0;
  return markdown > 0 && markdown >= (weights["text/html"] ?? 0);
}

// What JavaScript does in the browser: these pages say that there are no torrents
// yet (#none), until there are, or that the numbers can't be loaded (#failed).
async function liveState({ pathname }) {
  if (!["/dumps/", "/status/"].includes(pathname)) return {};
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(reject, 3000, new Error("too slow")); });
  try {
    const status = await Promise.race([load([STATUS_URL]), timeout]);
    if (!status?.collection.total_torrents) return {};
    const { updated_at, collection: c } = status;
    return {
      hide: "none",
      text: `WikiSeed has published ${count(c.total_torrents, "torrent")} with a total size of ${size(c.total_size_bytes)}. `
        + `The number of torrents with enough seeders is ${c.healthy_torrents}. These numbers were last updated on ${date(updated_at)}.\n\n`
        + `The full list of torrents, including their magnet links and files, is available as JSON at ${MANIFEST_URL}\n\n`,
    };
  } catch {
    return { hide: "none", show: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

// ----- HTML to Markdown -----

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => s
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
  .replace(/&(\w+);/g, (whole, name) => ENTITIES[name] ?? whole);

const SKIPPED = new Set(["button", "form", "input", "label", "script", "select", "style", "svg", "template"]);
const VOID = new Set(["br", "hr", "img", "input", "wbr"]);

// Knows the elements this site uses. Anything else comes out as its text.
async function toMarkdown(page, url, live) {
  let title = "", description = "", out = "", text = "";
  let skipping = 0, verbatim = false, cells = null, inHead = false, level = 1;
  const lists = [];

  const newBlock = () => { out = out.trimEnd(); if (out) out += "\n\n"; };
  // Runs change() on everything that was written between the start and the end tag.
  const wrap = (element, change) => {
    const start = out.length;
    element.onEndTag(() => { out = out.slice(0, start) + change(out.slice(start)); });
  };

  const write = {
    h1: (e) => heading(e, 1), h2: (e) => heading(e, 2), h3: (e) => heading(e, 3), dt: (e) => heading(e, level + 1, level),
    p: block, dd: block, figcaption: block, div: block, section: block,
    a: (e) => {
      const href = e.getAttribute("href");
      if (href) wrap(e, (s) => `[${s}](${new URL(href, url)})`);
    },
    strong: (e) => wrap(e, (s) => `**${s}**`),
    code: (e) => { if (!verbatim) wrap(e, (s) => `\`${s}\``); },
    br: () => { out = `${out.trimEnd()}  \n`; },
    pre: (e) => {
      newBlock();
      verbatim = true;
      wrap(e, (s) => { verbatim = false; return `\`\`\`\n${s.trim()}\n\`\`\`\n\n`; });
    },
    blockquote: (e) => {
      newBlock();
      wrap(e, (s) => `${s.trim().replace(/^/gm, "> ")}\n\n`);
    },
    ul: (e) => list(e, () => "- "),
    ol: (e) => list(e, (n) => `${n}. `),
    li: (e) => {
      const l = lists.at(-1);
      out = `${out.trimEnd()}${l.items ? "\n" : "\n\n"}${l.marker(++l.items)}`;
      wrap(e, (s) => s.trim());
    },
    table: block,
    thead: (e) => { inHead = true; e.onEndTag(() => { inHead = false; }); },
    tr: (e) => {
      cells = [];
      wrap(e, () => {
        const row = `| ${cells.join(" | ")} |\n${inHead ? `|${" --- |".repeat(cells.length)}\n` : ""}`;
        cells = null;
        return row;
      });
    },
    td: cell, th: cell,
  };
  function heading(e, depth, remembered = depth) {
    level = remembered;
    newBlock();
    out += `${"#".repeat(depth)} `;
    e.onEndTag(newBlock);
  }
  function block(e) {
    if (cells) return;    // inside a table everything stays on one line
    newBlock();
    e.onEndTag(newBlock);
  }
  function list(e, marker) {
    newBlock();
    lists.push({ marker, items: 0 });
    e.onEndTag(() => { lists.pop(); newBlock(); });
  }
  function cell(e) {
    wrap(e, (s) => { cells.push(s.trim().replace(/\s+/g, " ")); return ""; });
  }

  await new HTMLRewriter()
    .on("title", { text(t) { title += t.text; } })
    .on('meta[name="description"]', { element(e) { description = e.getAttribute("content"); } })
    .on("main *", {
      element(e) {
        const id = e.getAttribute("id");
        const hidden = id === live.hide || (e.hasAttribute("hidden") && id !== live.show);
        if (id && id === live.hide && live.text && !skipping) { newBlock(); out += live.text; }
        if (skipping || hidden || SKIPPED.has(e.tagName)) {
          if (!VOID.has(e.tagName)) { skipping++; e.onEndTag(() => { skipping--; }); }
          return;
        }
        write[e.tagName]?.(e);
      },
    })
    .on("main", {
      text(t) {
        text += t.text;
        if (!t.lastInTextNode) return;
        let s = decode(text);
        text = "";
        if (skipping) return;
        if (!verbatim) {
          s = s.replace(/\s+/g, " ");
          if (!out || /\s$/.test(out)) s = s.trimStart();
        }
        out += s;
      },
    })
    .transform(page).text();

  const front = { title: decode(title.trim()), description: decode(description), url: `${url.origin}${url.pathname}` };
  const lines = Object.entries(front).filter(([, value]) => value).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return `---\n${lines.join("\n")}\n---\n\n${out.trim()}\n`;
}
