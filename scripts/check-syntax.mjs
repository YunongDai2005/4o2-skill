import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

for (const dir of ['sdk', 'tools', 'packages/4o2-cli', 'examples']) {
  for (const file of readdirSync(dir, { recursive: true })) {
    if (/\.m?js$/.test(file)) execFileSync(process.execPath, ['--check', join(dir, file)], { stdio: 'inherit' });
  }
}
