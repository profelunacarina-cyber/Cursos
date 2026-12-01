import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('un runner inexistente devuelve 78 e identifica el error de entorno', (t) => {
  const script = fileURLToPath(new URL('./check-test-dependency.js', import.meta.url));
  const runner = `runner-inexistente-${randomUUID()}`;
  const directory = mkdtempSync(join(tmpdir(), 'check-test-dependency-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const stderrPath = join(directory, 'stderr.log');
  const stderrFd = openSync(stderrPath, 'w');

  try {
    const result = spawnSync(process.execPath, [script, runner], {
      stdio: ['ignore', 'inherit', stderrFd]
    });
    const stderr = readFileSync(stderrPath, 'utf8');

    assert.ifError(result.error);
    assert.equal(result.status, 78, stderr);
    assert.ok(stderr.startsWith(`[ENTORNO] Falta ${runner} `), stderr);
  } finally {
    closeSync(stderrFd);
  }
});
