import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// A network error, failed authorization or unexpected metadata stops release.
export async function available(name, version, get = fetch) {
  const r = await get('https://registry.npmjs.org/' + name + '/' + version,
    { signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (r.status === 404 && await r.json() === 'version not found: ' + version) return true;
  if (r.status === 200) {
    const existing = await r.json();
    if (existing.name === name && existing.version === version) return false;
  }
  throw Error('Could not verify npm version availability');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { name, version } = JSON.parse(readFileSync(new URL('../packages/4o2-cli/package.json', import.meta.url)));
  console.log(await available(name, version));
}
