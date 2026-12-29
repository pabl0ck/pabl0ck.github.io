import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, dirname, relative} from 'node:path';
import {demos} from '../assets/js/diagrams.mjs';
import {experimentIds, experimentMarkup} from '../assets/js/playground-view.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(resolve(root, path), 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const papers = JSON.parse(await read('content/papers.json'));
const ids = new Set();
for (const p of papers) {
  if (!/^[a-z][a-z0-9-]*$/.test(p.id) || ids.has(p.id)) throw new Error(`Invalid or duplicate paper id: ${p.id}`);
  ids.add(p.id);
  if (!demos[p.diagram] && !experimentIds.has(p.diagram)) throw new Error(`Missing diagram for ${p.id}`);
  for (const l of p.links) if (!l.url.startsWith('https://')) throw new Error(`Expected HTTPS source for ${p.id}`);
  if (p.formalization && !p.formalization.url.startsWith('https://')) throw new Error(`Expected HTTPS formalization url for ${p.id}`);
  if (p.award && !p.award.url.startsWith('https://')) throw new Error(`Expected HTTPS award url for ${p.id}`);
}
const authors = p => p.authors.map(a => a === 'P. Barros' ? `<strong>${escape(a)}</strong>` : escape(a)).join(', ') + '.';
const links = p => p.links.map(l => `<a href="${escape(l.url)}">${escape(l.label)}</a>`).join(' · ');
const status = p => [escape(p.status), links(p)].filter(Boolean).join(' · ');

function publications() {
  let group = '';
  return papers.map((p, i) => {
    const heading = group === p.group ? '' : `<div class="pub-group-title">${escape(p.group)}</div>\n`;
    group = p.group;
    return `${heading}<article class="pub-card">
  <div class="pub-icon">${String(i + 1).padStart(2, '0')}</div>
  <div><h3><a class="publication-title" href="research.html#${p.id}">${escape(p.title)}</a></h3>
    <p>${authors(p)}</p><span class="pub-tag">${status(p)}</span></div>
  <a class="pub-explain" href="research.html#${p.id}" aria-label="Read the explanation of ${escape(p.title)}">Explore</a>
</article>`;
  }).join('\n');
}
function controls(id) {
  const d = demos[id];
  if (d.type === 'range') return `<label class="demo-range" for="control-${id}"><span>${escape(d.label)}</span><input id="control-${id}" type="range" min="${d.min}" max="${d.max}" value="${d.value}" data-input></label>`;
  return `<div class="demo-toggles" role="group" aria-label="${id === 'completion' ? 'Matrix display' : 'Gradient pattern'}">${d.options.map(o => `<button type="button" data-value="${o.value}" aria-pressed="${o.value === d.value}">${escape(o.label)}</button>`).join('')}</div>`;
}
function explainers() {
  return papers.map(p => {
    const expanded = experimentIds.has(p.diagram);
    const initial = expanded ? null : demos[p.diagram].render(demos[p.diagram].value);
    const awardBadge = p.award ? `<a class="paper-award" href="${escape(p.award.url)}">${escape(p.award.label)}</a>` : '';
    const formalBadge = p.formalization ? `<a class="paper-formalization" href="${escape(p.formalization.url)}" title="${escape(p.formalization.summary)}">${escape(p.formalization.label)}</a>` : '';
    const overview = `
    <div class="paper-topic">${escape(p.topic)}</div>
    <h2 id="heading-${p.id}">${escape(p.shortTitle)}</h2>
    <p class="paper-full-title">${escape(p.title)}</p>
    <p class="paper-authors">${authors(p)}</p>
    <div class="paper-badges"><div class="paper-status">${escape(p.group === 'In Preparation' ? p.status : p.group === 'Published' ? p.status : 'Preprint · Under review')}</div>${awardBadge}${formalBadge}</div>`;
    const detail = `
    <p class="paper-question">${escape(p.question)}</p>
    <p>${escape(p.idea)}</p>
    <div class="paper-result"><h3>${p.group === 'In Preparation' ? 'Research direction' : 'Main result'}</h3><p>${escape(p.result)}</p></div>
    <div class="paper-application"><div class="application-kicker">Where it matters</div><h3>${escape(p.applicationLabel)}</h3><p>${escape(p.application)}</p></div>
    ${p.links.length ? `<div class="paper-source-links">${links(p)}</div>` : ''}`;
    const visual = expanded ? experimentMarkup(p.diagram) : `
    <div class="visual-label">${p.diagram === 'completion' ? 'Explore the application' : 'Explore the idea'}</div>
    <div class="demo-canvas" data-canvas>${initial.svg}</div>
    <div class="demo-controls" data-controls hidden>${controls(p.diagram)}</div>
    <p class="demo-readout" data-readout aria-live="polite" aria-atomic="true">${escape(initial.readout)}</p>`;
    return `<article class="paper-explainer${expanded ? ' has-playground' : ''}" id="${p.id}" data-category="${p.category}" aria-labelledby="heading-${p.id}">
  <div class="paper-copy">
    ${expanded ? `<div class="paper-overview">${overview}</div><div class="paper-detail">${detail}</div>` : overview + detail}
  </div>
  <figure class="paper-visual${expanded ? ' experiment-visual' : ''}" ${expanded ? '' : `data-demo="${p.diagram}"`}>
    ${visual}
    <div class="paper-formula" aria-label="Mathematical idea">${escape(p.formula)}</div>
    <figcaption>${escape(p.caption)}</figcaption>
    <p class="visual-source-note">${escape(p.sourceNote)}</p>
  </figure>
</article>`;
  }).join('\n');
}
// Match each index sketch to its paper even when the publication list is reordered.
const indexEntries = {
  halpern: ['Halpern iteration', '<circle cx="18" cy="25" r="14"/><circle cx="30" cy="25" r="14"/><path d="M6 5 22 17"/><circle cx="22" cy="17" r="2" fill="currentColor"/>'],
  pcrm: ['P-CRM', '<circle cx="24" cy="24" r="18" opacity=".5"/><path d="M6 24 33 8.4V39.6ZM6 24H24L33 8.4M24 24 33 39.6"/><circle cx="24" cy="24" r="2" fill="currentColor"/>'],
  polyhedral: ['3PM / A3PM', '<path d="M5 37Q7 6 40 8M4 26 19 7 40 4M8 14 39 38M23 15 37 20 32 31Z"/>'],
  'deep-centralization': ['Deep centralization', '<path d="M5 40 19 7 42 31Z"/><path d="M13 23 31 19 24 35ZM22 21 28 27 19 29Z"/>'],
  flexgrad: ['FlexGrad', '<path d="M4 9Q25 66 44 8" opacity=".5"/><path d="M5 10 37 24 14 30 29 35 23 37"/><circle cx="5" cy="10" r="2" fill="currentColor"/><circle cx="23" cy="37" r="2" fill="currentColor"/>'],
  ddp: ['Dual dynamic programming', '<path d="M4 7Q21 62 44 10"/><path d="M4 16 23 40M6 35H40M21 41 44 18" opacity=".75"/>'],
  bsddp: ['Bidirectional SDDP', '<path d="M6 24 21 13 39 5M21 13 39 20M6 24 21 35 39 43M21 35 39 28"/><g fill="currentColor"><circle cx="6" cy="24" r="2"/><circle cx="21" cy="13" r="2"/><circle cx="39" cy="5" r="2"/></g>'],
  equilibria: ['Moving equilibria', '<path d="M3 23Q13 -6 24 23T45 23"/><path d="M3 32Q13 3 24 32T45 32" stroke-dasharray="3 4"/>'],
  'regularized-sddp': ['Regularized SDDP', '<rect x="17" y="5" width="17" height="38" fill="currentColor" fill-opacity=".1" stroke-dasharray="3 3"/><path d="M4 8Q19 49 44 20M6 22 22 34 43 29"/><circle cx="22" cy="34" r="2" fill="currentColor"/>']
};

function indexLink(paper) {
  const [name, sketch] = indexEntries[paper.id] ?? [paper.topic, ''];
  return `<a href="#${paper.id}" data-index-category="${paper.category}">
    <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${sketch}</svg>
    <span><strong>${escape(name)}</strong>${escape(paper.shortTitle)}</span>
    <span class="index-arrow" aria-hidden="true">↓</span>
  </a>`;
}
const common = {
  publications: publications(),
  explainers: explainers(),
  paper_index: papers.map(indexLink).join('\n')
};
async function render(path, values, stack = []) {
  if (stack.includes(path)) throw new Error(`Circular HTML include: ${path}`);
  let html = await read(path);
  const includes = [...html.matchAll(/\{\{> ([a-z0-9/-]+)\}\}/g)];
  for (const match of includes) html = html.replace(match[0], await render(`src/${match[1]}.html`, values, [...stack, path]));
  html = html.replace(/\{\{([a-z_]+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`Unknown placeholder: ${name} in ${path}`);
    return values[name];
  });
  return html;
}
for (const [page, values] of Object.entries({
  index: {
    title: 'Pablo Barros | Applied Mathematics',
    description: 'Pablo Barros — optimization, machine learning, and decisions under uncertainty. Explore research, teaching, places, and updates.',
    page_styles: ['updates', 'places'].map(name => `<link rel="stylesheet" href="assets/css/${name}.css">`).join('\n  '),
    explained_current: ''
  },
  research: {title: 'Research, explained | Pablo Barros', description: 'Explore the ideas, applications, and interactive visualizations behind Pablo Barros’s nine research papers in optimization, machine learning, and stochastic programming.', page_styles: '<link rel="stylesheet" href="assets/css/research.css">', explained_current: 'aria-current="page"'}
})) {
  const output = resolve(root, `${page}.html`);
  const html = await render(`src/pages/${page}.html`, {...common, ...Object.fromEntries(Object.entries(values).map(([k,v]) => [k, ['title','description'].includes(k) ? escape(v) : v]))});
  await writeFile(output, `<!-- Generated by node scripts/build.mjs. Edit src/, content/, and assets/; see README.md. -->\n${html.replace(/[ \t]+$/gm, '')}`);
  console.log(`Built ${relative(root, output)}`);
}
