// prerender.mjs — write the data.js + render.js output into index.html and
// demos.html as static HTML, so non-JS crawlers see the real body content.
//
// It imports the SAME render functions the browser uses and runs them against a
// minimal fake container (they only ever set container.innerHTML), so the static
// markup is byte-identical to the client-rendered DOM. Re-running is idempotent:
// each injected region is wrapped in <!--pr:ID:start/end--> sentinels and
// replaced in place on subsequent runs.
//
// Usage (re-run after editing assets/js/data.js):
//   node scripts/prerender.mjs
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const data = await import(pathToFileURL(join(root, "assets/js/data.js")).href);
const render = await import(pathToFileURL(join(root, "assets/js/render.js")).href);

// render.* functions take a container and assign container.innerHTML; capture it.
const cap = (fn) => {
  const c = { innerHTML: "" };
  fn(c);
  return c.innerHTML;
};

const blocks = {
  nav: cap((c) => render.renderNav(c, { siteTitle: data.profile.name, items: data.nav })),
  "hero-text": cap((c) => render.renderHero(c, data.profile)),
  projects: cap((c) => render.renderSections(c, data.sections)),
  experience: cap((c) => render.renderExperience(c, data.experience)),
  skills: cap((c) => render.renderSkillGrid(c, data.skills)),
  education: cap((c) =>
    render.renderEducationAndPublications(c, {
      education: data.education,
      educationNote: data.educationNote,
      publications: data.publications,
    })),
  footer: cap((c) => render.renderFooter(c, data.footerText)),
  demos: cap((c) => render.renderDemos(c, data.demos)),
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function inject(html, id, content) {
  const start = `<!--pr:${id}:start-->`;
  const end = `<!--pr:${id}:end-->`;
  const payload = `${start}${content}${end}`;
  if (html.includes(start)) {
    const re = new RegExp(esc(start) + "[\\s\\S]*?" + esc(end));
    return html.replace(re, payload);
  }
  // first run: fill the empty container <tag ... id="ID" ...></tag>
  const re = new RegExp(`<(div|section)((?:[^>]*\\s)?id="${id}"[^>]*)></\\1>`);
  if (!re.test(html)) throw new Error(`container #${id} not found or not empty in target`);
  return html.replace(re, (_m, tag, attrs) => `<${tag}${attrs}>${payload}</${tag}>`);
}

async function build(file, ids) {
  const path = join(root, file);
  let html = await readFile(path, "utf8");
  for (const id of ids) html = inject(html, id, blocks[id]);
  await writeFile(path, html);
  console.log(`prerendered ${file}: [${ids.join(", ")}]`);
}

await build("index.html", ["nav", "hero-text", "projects", "experience", "skills", "education", "footer"]);
await build("demos.html", ["nav", "demos", "footer"]);
console.log("done");
