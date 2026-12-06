import { profile, nav, demos, footerText } from "./data.js";
import { renderNav, renderFooter, renderDemos } from "./render.js";

// Skip client render when the body was prerendered to static HTML
// (scripts/prerender.mjs); render client-side only if the container is empty.
const fill = (id, fn) => {
  const el = document.getElementById(id);
  if (el && el.children.length === 0) fn(el);
};

fill("nav", (el) => renderNav(el, { siteTitle: profile.name, items: nav }));
fill("demos", (el) => renderDemos(el, demos));
fill("footer", (el) => renderFooter(el, footerText));
