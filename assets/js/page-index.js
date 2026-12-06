import {
  profile,
  nav,
  sections,
  experience,
  skills,
  education,
  educationNote,
  publications,
  footerText,
} from "./data.js";
import {
  renderNav,
  renderFooter,
  renderHero,
  renderSections,
  renderExperience,
  renderSkillGrid,
  renderEducationAndPublications,
} from "./render.js";

// If the body was prerendered to static HTML (scripts/prerender.mjs), the
// container already holds its elements — skip to avoid double-rendering. When
// served un-prerendered, the container is empty and we render client-side.
const fill = (id, fn) => {
  const el = document.getElementById(id);
  if (el && el.children.length === 0) fn(el);
};

fill("nav", (el) => renderNav(el, { siteTitle: profile.name, items: nav }));
fill("hero-text", (el) => renderHero(el, profile));
fill("projects", (el) => renderSections(el, sections));
fill("experience", (el) => renderExperience(el, experience));
fill("skills", (el) => renderSkillGrid(el, skills));
fill("education", (el) =>
  renderEducationAndPublications(el, { education, educationNote, publications }));
fill("footer", (el) => renderFooter(el, footerText));
