import { readFile, writeFile } from 'node:fs/promises';

const siteUrl = 'https://mdntmrktvox.netlify.app';
const libraryUrl = siteUrl + '/library/';
const feedUrl = libraryUrl + 'linkjar.xml';
const catalog = JSON.parse(await readFile(new URL('../public/library/catalog.json', import.meta.url), 'utf8'));
const output = new URL('../public/library/linkjar.xml', import.meta.url);

if (!Array.isArray(catalog.items)) {
  throw new Error('Expected an items array in the Reading Room catalog.');
}

function escapeXml(value) {
  return value.replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function publicLinkjarUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['linkjar.to', 'linkjar.me'].includes(url.hostname) ||
        url.username || url.password || url.port || url.search || url.hash ||
        url.pathname === '/') return null;
    return url;
  } catch {
    return null;
  }
}

function publicationDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

const entries = [];
const seenIds = new Set();
const seenUrls = new Set();
for (const item of catalog.items) {
  const { id, title, category, description, publishedAt } = item ?? {};
  if (typeof id !== 'string' || !id.trim() || typeof title !== 'string' || !title.trim() ||
      typeof category !== 'string' || !category.trim() || /^draft$/i.test(category.trim()) ||
      /^\s*\[draft\]/i.test(title)) continue;

  const url = publicLinkjarUrl(item.url);
  if (!url) continue;
  const key = url.href.replace(/\/+$/, '');
  if (seenIds.has(id) || seenUrls.has(key)) continue;
  seenIds.add(id);
  seenUrls.add(key);
  entries.push({ id, title, category, description, url: url.href, date: publicationDate(publishedAt) });
}

// Dated entries appear newest first. Older catalog entries have no publication dates.
entries.sort((first, second) => (second.date?.getTime() ?? Number.MIN_SAFE_INTEGER) - (first.date?.getTime() ?? Number.MIN_SAFE_INTEGER));

const feed = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
  '  <channel>',
  '    <title>MDNT MRKT PRESS | Linkjar publications</title>',
  '    <link>' + libraryUrl + '</link>',
  '    <description>Linkjar publications listed in the MDNT MRKT Reading Room.</description>',
  '    <language>en</language>',
  '    <atom:link href="' + feedUrl + '" rel="self" type="application/rss+xml"/>',
];
for (const { id, title, category, description, url, date } of entries) {
  feed.push(
    '    <item>',
    '      <title>' + escapeXml(title) + '</title>',
    '      <link>' + escapeXml(url) + '</link>',
    '      <guid isPermaLink="false">urn:mdnt-mrkt:linkjar:' + escapeXml(id) + '</guid>',
    '      <category>' + escapeXml(category) + '</category>',
  );
  if (typeof description === 'string' && description.trim()) {
    feed.push('      <description>' + escapeXml(description) + '</description>');
  }
  if (date) feed.push('      <pubDate>' + date.toUTCString() + '</pubDate>');
  feed.push('    </item>');
}
feed.push('  </channel>', '</rss>', '');

await writeFile(output, feed.join('\n'));
console.log('Generated Linkjar RSS with ' + entries.length + ' Reading Room entries.');


// Install consent-gated X advertising measurement on public HTML at build time.
import { readdir } from 'node:fs/promises';
const publicRoot = new URL('../public/', import.meta.url);
const xAdsAsset = "/* MDNT MRKT: optional X advertising measurement; never load before consent. */\n(function xAdvertisingConsent(){\n  \"use strict\";\n  if(location.hostname!==\"mdntmrktvox.netlify.app\" || /^\\/(?:admin|private)(?:\\/|$)/i.test(location.pathname)) return;\n  const key=\"mdnt_x_ads_consent_v1\";\n  let storage;\n  try { storage=window.localStorage; storage.getItem(key); } catch { return; }\n  const blocked=()=>navigator.globalPrivacyControl===true || navigator.doNotTrack===\"1\" || window.doNotTrack===\"1\" || storage.getItem(\"mdnt_analytics_optout\")===\"1\";\n  if(blocked()) return;\n  let loaded=false;\n  function enable(){\n    if(loaded || blocked() || storage.getItem(key)!==\"allow\") return;\n    if(window.twq) return;\n    loaded=true;\n    !function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');\n    window.twq('config','rmup2');\n  }\n  const panel=document.createElement(\"section\");\n  panel.setAttribute(\"aria-label\",\"Advertising privacy preferences\");\n  Object.assign(panel.style,{padding:\"1rem\",margin:\"1rem auto\",maxWidth:\"70rem\",font:\"14px/1.5 system-ui,sans-serif\",color:\"#fff\",background:\"#151515\",border:\"1px solid #777\"});\n  const label=document.createElement(\"p\");\n  const controls=document.createElement(\"div\");\n  Object.assign(controls.style,{display:\"flex\",gap:\"0.5rem\",flexWrap:\"wrap\"});\n  const button=(name,action)=>{\n    const b=document.createElement(\"button\"); b.type=\"button\"; b.textContent=name;\n    Object.assign(b.style,{padding:\"0.5rem 0.8rem\",background:\"#FBB800\",color:\"#111\",border:\"1px solid #111\",cursor:\"pointer\",font:\"inherit\"});\n    b.addEventListener(\"click\",action); return b;\n  };\n  function render(){\n    const choice=storage.getItem(key);\n    label.textContent=choice===\"allow\"?\"Advertising measurement is enabled for this browser. X may receive website activity and device/browser information to measure ads. You may withdraw permission below.\":choice===\"deny\"?\"Advertising measurement is off. You can change your preference below.\":\"Optional advertising measurement: allow the X advertising pixel to measure visits and advertising performance? X may receive website activity and device/browser information. The site works without this. Your choice is saved in this browser.\";\n    controls.replaceChildren();\n    if(choice!==\"allow\") controls.append(button(\"Allow advertising measurement\",()=>{storage.setItem(key,\"allow\");render();enable();}));\n    if(choice!==\"deny\") controls.append(button(choice===\"allow\"?\"Withdraw advertising consent\":\"Decline\",()=>{storage.setItem(key,\"deny\");if(loaded)location.reload();else render();}));\n    const policy=document.createElement(\"a\");policy.href=\"https://x.com/en/privacy\";policy.textContent=\"X privacy policy\";policy.target=\"_blank\";policy.rel=\"noopener noreferrer\";policy.style.color=\"#FBB800\";controls.append(policy);\n  }\n  panel.append(label,controls);\n  const footer=document.querySelector(\"footer\");\n  if(footer)footer.after(panel);else document.body.append(panel);\n  render();enable();\n  document.addEventListener(\"click\",()=>{if(loaded && blocked())location.reload();});\n  window.addEventListener(\"storage\",e=>{if(e.key===key||e.key===\"mdnt_analytics_optout\"){if(loaded && (blocked()||storage.getItem(key)!==\"allow\"))location.reload();else if(!blocked()){render();enable();}else panel.remove();}});\n})();\n";
await writeFile(new URL('x-ads-consent.js', publicRoot), xAdsAsset, 'utf8');
const xAdsTag = '<script defer src="/x-ads-consent.js"></script>';
async function addXAdsScript(dir, relative = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || /^(admin|private)$/i.test(entry.name)) continue;
    const url = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) await addXAdsScript(url, relative + entry.name + '/');
    else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
      const html = await readFile(url, 'utf8');
      if (!html.includes('/x-ads-consent.js') && /<\/body\s*>/i.test(html)) {
        await writeFile(url, html.replace(/<\/body\s*>/i, xAdsTag + '\n$&'), 'utf8');
      }
    }
  }
}
await addXAdsScript(publicRoot);
console.log('Added opt-in X advertising measurement to public HTML pages.');
