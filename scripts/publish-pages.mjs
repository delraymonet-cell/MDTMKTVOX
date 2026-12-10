import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const documentHead = await readFile(new URL('../templates/document-head.html', import.meta.url), 'utf8');

export function renderPage(html, filename) {
  const closingHeads = [...html.matchAll(/<\/head\s*>/gi)];
  if (closingHeads.length !== 1) {
    throw new Error(`Expected one closing head tag in ${filename}.`);
  }
  const { index } = closingHeads[0];
  return html.slice(0, index) + documentHead + html.slice(index);
}

async function renderDirectory(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = join(directory, entry.name);
    if (entry.isDirectory()) {
      await renderDirectory(filename);
    } else if (entry.isFile() && /\.html$/i.test(entry.name)) {
      const html = await readFile(filename, 'utf8');
      await writeFile(filename, renderPage(html, filename));
    }
  }
}

if (import.meta.main) {
  const source = new URL('../public/', import.meta.url);
  const output = new URL('../dist/', import.meta.url);
  await rm(output, { recursive: true, force: true });
  await cp(source, output, { recursive: true });
  await renderDirectory(fileURLToPath(output));
}
