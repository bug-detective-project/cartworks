// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const client = fileURLToPath(new URL('../..', import.meta.url));

it('the committed client types match the contract', () => {
  // The same command as `npm run contract:types`, written to a folder of its own.
  const folder = mkdtempSync(join(tmpdir(), 'cartworks-contract-'));
  try {
    const fresh = join(folder, 'schema.d.ts');
    execFileSync('npx', ['--no-install', 'openapi-typescript', '../server/openapi.yaml', '-o', fresh], { cwd: client, stdio: 'pipe' });
    expect(readFileSync(new URL('./schema.d.ts', import.meta.url), 'utf8')).toBe(readFileSync(fresh, 'utf8'));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}, 30_000);
