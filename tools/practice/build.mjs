// Builds the free practice pages from the LogiCubed app's own engine and content.
//
//   npm i --no-save esbuild            (once, anywhere above this folder)
//   node tools/practice/build.mjs ../LogiCubed
//
// Writes practice/engine.js (the engine bundled for browsers), practice/chapters.js,
// practice/index.html, one practice/<chapter>/index.html per chapter, and the practice
// entries in sitemap.xml. Re-run it after the app's generators, tricks or chapter list change.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..');
const app = path.resolve(process.argv[2] || path.join(site, '../LogiCubed'));
const src = path.join(app, 'src');
if (!fs.existsSync(path.join(src, 'engine/registry.ts'))) throw new Error('LogiCubed source not found at ' + app);

const common = {
  bundle: true,
  logLevel: 'warning',
  alias: { '@lc': src, 'react-native': path.join(here, 'rn-stub.js') },
  tsconfigRaw: { compilerOptions: { strict: true } },
  // A production build, so the statement banks hold only reviewed items (src/engine/core/bank.ts).
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.EXPO_PUBLIC_BANK_PREVIEW': '"0"' },
};

// 1. The browser bundle.
await build({ ...common, entryPoints: [path.join(here, 'web-entry.ts')], format: 'iife', minify: true, target: 'es2017', outfile: path.join(site, 'practice/engine.js') });

// 2. A Node bundle of the same modules plus chapter names and hooks, for writing the pages.
const tmp = path.join(here, '.build-data.mjs');
fs.writeFileSync(path.join(here, '.entry.ts'), [
  "export { GENERATORS } from '@lc/engine/registry';",
  "export { WORLDS } from '@lc/chapters';",
  "export { TRICKS, CHAPTER_TRICKS } from '@lc/content/tricks';",
  "export { HOOKS } from '@lc/lessons/index';",
].join('\n'));
await build({ ...common, entryPoints: [path.join(here, '.entry.ts')], format: 'esm', platform: 'node', outfile: tmp });
const { GENERATORS, WORLDS, TRICKS, CHAPTER_TRICKS, HOOKS } = await import(pathToFileURL(tmp).href + '?' + Date.now());
fs.rmSync(tmp); fs.rmSync(path.join(here, '.entry.ts'));

const ORIGIN = 'https://logicubed.groundlearn.com';
const IOS = 'https://apps.apple.com/app/apple-store/id6840308295?pt=129851090&amp;ct=website&amp;mt=8';
const PLAY = 'https://play.google.com/store/apps/details?id=com.logicubed.app&amp;referrer=utm_source%3Dwebsite%26utm_medium%3Dweb%26utm_campaign%3Dpractice';
const NEEDS_FIGURE = /shown|this net|the figure|diagram|which number marks|in the figure/i;
const readsAsText = (q) => !NEEDS_FIGURE.test(q.stem) && q.options.every((o) => o.visual == null);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const human = (id) => id.replace(/-/g, ' ').replace(/^ds /, 'data sufficiency: ').replace(/^./, (c) => c.toUpperCase());
const WORLD_NAMES = { word: 'Word City', arrangement: 'Arrangement Island', logic: 'Logic Lab', shape: 'Shape Galaxy' };

// A subtype goes on the web only if every sampled question of it reads as plain text.
function webSubtypes(id) {
  const g = GENERATORS[id];
  const seen = {};
  for (const d of [1, 3, 5]) for (let s = 1; s <= 80; s++) {
    const q = g.generate({ seed: s * 7919 + d, difficulty: d });
    const v = (seen[q.subtype] ??= { n: 0, ok: 0 });
    v.n++; if (readsAsText(q)) v.ok++;
  }
  return Object.entries(seen).filter(([, v]) => v.ok === v.n).map(([k]) => k);
}

function example(id, subs) {
  for (let s = 1; s < 500; s++) {
    const q = GENERATORS[id].generate({ seed: s, difficulty: 2 });
    if (readsAsText(q) && subs.includes(q.subtype) && q.options.some((o) => o.misstep?.note)) return q;
  }
  return null;
}

const head = ({ title, desc, url, ld }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; script-src 'self' https://static.cloudflareinsights.com; connect-src https://cloudflareinsights.com">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#4F46E5">
<link rel="icon" type="image/png" sizes="64x64" href="/favicon.png">
<link rel="apple-touch-icon" href="/img/icon.png">
<meta name="apple-itunes-app" content="app-id=6840308295">
<meta property="og:type" content="website">
<meta property="og:site_name" content="LogiCubed by GroundLearn">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ORIGIN}/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/practice/practice.css">
${ld ? `<script type="application/ld+json">\n${JSON.stringify(ld)}\n</script>\n` : ''}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <div class="wrap">
    <a class="brand" href="/"><img src="/img/icon.png" width="34" height="34" alt="">LogiCubed</a>
    <nav class="nav" aria-label="Main">
      <a href="/practice/">Free practice</a>
      <a href="/#worlds" class="xl">Chapters</a>
      <a href="https://groundlearn.com/get/logicubed/" class="keep">Download</a>
      <a href="https://groundlearn.com/" class="keep gl">By GroundLearn</a>
    </nav>
  </div>
</header>
`;

const foot = (scripts) => `<footer>
  <div class="wrap">
    <ul class="foot">
      <li><a href="/">LogiCubed</a></li>
      <li><a href="/practice/">Free practice</a></li>
      <li><a href="https://groundlearn.com/">GroundLearn</a></li>
      <li><a href="https://cornerstone.groundlearn.com/">Cornerstone</a></li>
      <li><a href="https://otclearn.groundlearn.com/">OTC Learn</a></li>
      <li><a href="https://curioisland.groundlearn.com/">Curio Island</a></li>
      <li><a href="https://groundlearn.com/logicubed/privacy/">LogiCubed privacy</a></li>
      <li><a href="mailto:support@groundlearn.com?subject=LogiCubed">Contact</a></li>
    </ul>
    <p>© 2026 GroundLearn. LogiCubed is made by GroundLearn and is not affiliated with any exam body. Every question here is generated by the app's own engine, not copied from a book or past paper.</p>
    <p>App Store is a service mark of Apple Inc. Google Play is a trademark of Google LLC.</p>
  </div>
</footer>
${scripts}<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "4d9a89c8f06e40f4a2c14a1a95d9450d"}'></script>
</body>
</html>
`;

const appCta = (title) => `<section class="cta">
  <h2>See it, don't just read it</h2>
  <p>In the LogiCubed app, ${esc(title)} is a scene you can touch, and a wrong answer replays your own path so you can see where it split. Free, with no account.</p>
  <p class="btns"><a class="btn btn-sun" href="${IOS}">Download on the App Store</a> <a class="btn btn-sun" href="${PLAY}">Get it on Google Play</a></p>
</section>`;

const chapters = WORLDS.flatMap((w) => w.chapters.map((c) => ({ ...c, world: w.id })));
const pages = [];
const chapterIndex = {};

for (const c of chapters) {
  if (!GENERATORS[c.id]) continue;
  const subs = webSubtypes(c.id);
  const tricks = (CHAPTER_TRICKS[c.id] || []).map((t) => TRICKS[t]).filter(Boolean);
  const q = subs.length ? example(c.id, subs) : null;
  const url = `${ORIGIN}/practice/${c.id}/`;
  const title = subs.length ? `${c.title} reasoning questions with answers: free practice | LogiCubed` : `${c.title} reasoning: rules and shortcuts | LogiCubed`;
  const desc = `Free ${c.title.toLowerCase()} practice for placement, bank, SSC and MBA reasoning: ${subs.length ? 'fresh questions at three levels, each with a worked solution' : 'the rules that crack it'}${tricks.length ? ' and ' + tricks.length + ' shortcut tricks' : ''}.`;
  chapterIndex[c.id] = { title: c.title };
  pages.push({ ...c, url, live: subs.length > 0 });
  const wrong = q?.options.find((o) => o.id !== q.answerId && o.misstep?.note);
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'LearningResource', name: `${c.title} practice`, description: desc, url, learningResourceType: 'Practice questions', educationalLevel: 'Competitive exams', isAccessibleForFree: true, inLanguage: 'en', teaches: c.title, publisher: { '@type': 'Organization', name: 'GroundLearn', url: 'https://groundlearn.com/' } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'LogiCubed', item: ORIGIN + '/' },
      { '@type': 'ListItem', position: 2, name: 'Free practice', item: ORIGIN + '/practice/' },
      { '@type': 'ListItem', position: 3, name: c.title, item: url }] }] };

  const body = `<main id="main">
<div class="page"><div class="wrap narrow">
<p class="crumbs"><a href="/">LogiCubed</a> / <a href="/practice/">Free practice</a> / ${esc(c.title)}</p>
<p class="k">Chapter ${c.number} · ${esc(WORLD_NAMES[c.world])}</p>
<h1>${esc(c.title)}: ${subs.length ? 'free practice questions' : 'the rules that crack it'}</h1>
<p class="lede">${esc(HOOKS[c.id] || c.tagline)}</p>
${subs.length ? `<p class="small">Question types here: ${subs.map(human).map(esc).join(', ')}.</p>` : ''}
</div></div>
<div class="wrap narrow">
${tricks.length ? `<section class="blk">
<h2>The rules that crack it</h2>
<ul class="tricks">${tricks.map((t) => `<li><span class="glyph" aria-hidden="true">${esc(t.glyph)}</span><div><h3>${esc(t.title)}</h3><p>${esc(t.body)}</p></div></li>`).join('')}</ul>
</section>` : ''}
${q ? `<section class="blk">
<h2>A worked example</h2>
<div class="qcard static">
<div class="stem">${q.stem.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}</div>
<ul class="opts static">${q.options.map((o) => `<li${o.id === q.answerId ? ' class="right"' : ''}><b>${o.id}</b><span>${esc(o.label)}</span></li>`).join('')}</ul>
<p class="k2">Answer: ${q.answerId}</p>
<ol class="steps">${q.solutionSteps.map((s) => `<li>${esc(s.text)}</li>`).join('')}</ol>
${wrong ? `<p class="trick"><b>The trap in option ${wrong.id}. </b>${esc(wrong.misstep.note)}</p>` : ''}
</div>
</section>
<section class="blk" id="practice">
<h2>Practise now</h2>
<p>Every set is new: the questions are generated as you open the page, by the same engine as the app. Pick an answer to see the worked solution, and if you miss one, where your path split.</p>
<div data-practice data-chapter="${c.id}" data-subtypes="${subs.join(',')}" data-count="8"><noscript><p>Practice needs JavaScript. The worked example above works without it.</p></noscript><p class="small">Loading questions…</p></div>
</section>` : `<section class="blk">
<h2>Practise it in the app</h2>
<p>${esc(c.title)} questions are figures you turn, fold and compare, so they live in the app, where you can move them. The rules above are the ones the app teaches.</p>
</section>`}
${appCta(c.title)}
<p class="pn">${(() => { const i = chapters.findIndex((x) => x.id === c.id); const p = chapters[i - 1], n = chapters[i + 1]; return `${p ? `<a href="/practice/${p.id}/">← ${esc(p.title)}</a>` : '<span></span>'}<a href="/practice/">All chapters</a>${n ? `<a href="/practice/${n.id}/">${esc(n.title)} →</a>` : '<span></span>'}`; })()}</p>
</div>
</main>
`;
  fs.mkdirSync(path.join(site, 'practice', c.id), { recursive: true });
  fs.writeFileSync(path.join(site, 'practice', c.id, 'index.html'), head({ title, desc, url, ld }) + body + foot(q ? '<script src="/practice/engine.js"></script>\n<script src="/practice/practice.js"></script>\n' : ''));
}

// Hub
{
  const url = `${ORIGIN}/practice/`;
  const title = 'Free logical reasoning practice with worked solutions | LogiCubed';
  const desc = `Free reasoning practice in ${pages.length} chapters, from direction sense and blood relations to syllogisms and cubes. Fresh questions at three levels, each with a worked solution.`;
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'LogiCubed free practice', description: desc, url, hasPart: pages.map((p) => ({ '@type': 'LearningResource', name: p.title + ' practice', url: p.url })) };
  const worlds = WORLDS.map((w) => `<section class="blk">
<h2>${esc(w.name)}</h2>
<ul class="chap">${w.chapters.filter((c) => GENERATORS[c.id]).map((c) => `<li><a href="/practice/${c.id}/"><b>${c.number}. ${esc(c.title)}</b><span>${esc(HOOKS[c.id] || c.tagline)}</span></a></li>`).join('')}</ul>
</section>`).join('\n');
  const body = `<main id="main">
<div class="page"><div class="wrap narrow">
<p class="crumbs"><a href="/">LogiCubed</a> / Free practice</p>
<h1>Free reasoning practice</h1>
<p class="lede">${pages.length} chapters of logical reasoning for placement, bank, SSC and MBA exams. Every set is freshly generated, at three levels, with a worked solution for each question and the shortcut tricks for each chapter.</p>
</div></div>
<div class="wrap narrow">
${worlds}
${appCta('every chapter')}
</div>
</main>
`;
  fs.writeFileSync(path.join(site, 'practice/index.html'), head({ title, desc, url, ld }) + body + foot(''));
}

fs.writeFileSync(path.join(site, 'practice/chapters.js'), '// Written by tools/practice/build.mjs.\nwindow.LC_CHAPTERS = ' + JSON.stringify(chapterIndex) + ';\n');

// Sitemap: the home page plus every practice page.
const urls = [ORIGIN + '/', ORIGIN + '/practice/', ...pages.map((p) => p.url)];
fs.writeFileSync(path.join(site, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n');

console.log(`Wrote ${pages.length} chapter pages (${pages.filter((p) => p.live).length} with live practice) and the hub.`);
