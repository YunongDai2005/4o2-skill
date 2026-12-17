import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// A network error, failed authorization or unexpected metadata stops release.
export async function available(name, version, get = fetch, integrity) {
  const r = await get('https://registry.npmjs.org/' + name + '/' + version,
    { signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (r.status === 404 && await r.json() === 'version not found: ' + version) return true;
  if (r.status === 200) {
    const existing = await r.json();
    if (existing.name === name && existing.version === version && integrity && existing.dist?.integrity === integrity) return false;
  }
  throw Error('Unverified registry response or different archive for this version');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { name, version } = JSON.parse(readFileSync(new URL('../packages/4o2-cli/package.json', import.meta.url)));
  const integrity = 'sha512-' + createHash('sha512').update(readFileSync(process.env.ARCHIVE)).digest('base64');
  console.error(name, version, integrity);
  console.log(await available(name, version, fetch, integrity));
}
