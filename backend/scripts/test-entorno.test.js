// QA: cubre la separación entre «entorno roto» (78, [ENTORNO]) y «fallan los tests» (1)
// en check-test-dependency.js, run-test-suite.js y el script `test` de package.json.
// Cada caso arma una copia aislada del repo en un directorio temporal con runners falsos,
// así no depende de node_modules reales ni vuelve a ejecutar las suites del proyecto.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptsDir, '..', '..');
const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
const testScript = packageJson.scripts.test;

function nodeVersion(bin) {
  const result = spawnSync(bin, ['-p', 'process.versions.node'], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

const node22 = process.versions.node.startsWith('22.') ? process.execPath : '/usr/bin/node-22';
const hasNode22 = nodeVersion(node22)?.startsWith('22.') ?? false;
const otherNode = ['/usr/bin/node', '/usr/local/bin/node'].find(bin => {
  const version = nodeVersion(bin);
  return version && !version.startsWith('22.');
});

const tempDirs = [];
afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

const fakeRunnerSource = `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
const name = process.argv[1].split('/').pop();
if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, JSON.stringify({ name, args: process.argv.slice(2), node: process.versions.node }) + '\\n');
const code = Number(process.env['FAKE_' + name.toUpperCase() + '_EXIT'] ?? 0);
if (process.env['FAKE_' + name.toUpperCase() + '_SIGNAL']) process.kill(process.pid, process.env['FAKE_' + name.toUpperCase() + '_SIGNAL']);
process.exit(code);
`;

// Copia mínima del repo: scripts reales + node_modules/.bin con runners falsos.
function fakeRepo({ runners = ['jest', 'vitest'], executable = true } = {}) {
  const root = tempDir('qa-entorno-');
  mkdirSync(join(root, 'backend', 'scripts'), { recursive: true });
  mkdirSync(join(root, 'node_modules', '.bin'), { recursive: true });
  for (const file of ['check-test-dependency.js', 'run-test-suite.js', 'check-test-dependency.test.js']) {
    copyFileSync(join(scriptsDir, file), join(root, 'backend', 'scripts', file));
  }
  writeFileSync(join(root, 'package.json'), JSON.stringify({ type: 'module' }));
  for (const runner of runners) {
    const path = join(root, 'node_modules', '.bin', runner);
    writeFileSync(path, fakeRunnerSource);
    chmodSync(path, executable ? 0o755 : 0o644);
  }
  return root;
}

function runCheck(root, args, { node = node22 } = {}) {
  return spawnSync(node, [join(root, 'backend', 'scripts', 'check-test-dependency.js'), ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function runSuite(root, args, { node = node22, env = {}, path = process.env.PATH } = {}) {
  const log = join(root, 'runner.log');
  const result = spawnSync(node, [join(root, 'backend', 'scripts', 'run-test-suite.js'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PATH: path, FAKE_LOG: log, ...env }
  });
  const calls = existsSync(log)
    ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    : [];
  return { ...result, calls };
}

const describeNode22 = hasNode22 ? describe : describe.skip;

describeNode22('check-test-dependency.js', () => {
  test('con el runner ejecutable y Node 22 sale en 0 sin mensajes', () => {
    const root = fakeRepo();
    const result = runCheck(root, ['jest']);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  test.each(['jest', 'vitest'])('si falta %s devuelve 78 con el prefijo [ENTORNO]', runner => {
    const root = fakeRepo({ runners: [] });
    const result = runCheck(root, [runner]);
    expect(result.status).toBe(78);
    expect(result.stderr.startsWith(`[ENTORNO] Falta ${runner} `)).toBe(true);
  });

  test('si el runner existe pero no es ejecutable devuelve 78', () => {
    const root = fakeRepo({ executable: false });
    const result = runCheck(root, ['jest']);
    expect(result.status).toBe(78);
    expect(result.stderr).toMatch(/^\[ENTORNO\] /);
  });

  test('sin argumento de runner devuelve 78 y no 0', () => {
    const root = fakeRepo();
    const result = runCheck(root, []);
    expect(result.status).toBe(78);
    expect(result.stderr).toMatch(/^\[ENTORNO\] /);
  });

  test('si faltan el runner y Node 22 informa un solo error de entorno', () => {
    if (!otherNode) return;
    const root = fakeRepo({ runners: [] });
    const result = runCheck(root, ['jest'], { node: otherNode });
    expect(result.status).toBe(78);
    expect(result.stderr.match(/\[ENTORNO\]/g)).toHaveLength(1);
  });

  (otherNode ? test : test.skip)('con una versión de Node distinta de 22 devuelve 78 y la menciona', () => {
    const root = fakeRepo();
    const result = runCheck(root, ['jest'], { node: otherNode });
    expect(result.status).toBe(78);
    expect(result.stderr).toMatch(/^\[ENTORNO\] Se requiere Node\.js 22\.x/);
    expect(result.stderr).toContain(nodeVersion(otherNode));
  });
});

describeNode22('run-test-suite.js', () => {
  test.each([
    ['backend', 'jest'],
    ['frontend', 'vitest']
  ])('la suite %s devuelve 0 cuando %s pasa', (suite, runner) => {
    const root = fakeRepo();
    const result = runSuite(root, [suite]);
    expect(result.status).toBe(0);
    expect(result.calls.map(call => call.name)).toEqual([runner]);
  });

  test.each([1, 2, 78, 127])('si jest sale con %i (fallo de tests) la suite devuelve 1, nunca 78', code => {
    const root = fakeRepo();
    const result = runSuite(root, ['backend'], { env: { FAKE_JEST_EXIT: String(code) } });
    expect(result.status).toBe(1);
  });

  test('si vitest falla la suite frontend devuelve 1', () => {
    const root = fakeRepo();
    const result = runSuite(root, ['frontend'], { env: { FAKE_VITEST_EXIT: '1' } });
    expect(result.status).toBe(1);
  });

  test('si el runner muere por una señal la suite devuelve 1', () => {
    const root = fakeRepo();
    const result = runSuite(root, ['backend'], { env: { FAKE_JEST_SIGNAL: 'SIGTERM' } });
    expect(result.status).toBe(1);
  });

  test.each([
    ['backend', 'jest'],
    ['frontend', 'vitest']
  ])('si falta el runner de %s devuelve 78 sin ejecutar nada', (suite, runner) => {
    const root = fakeRepo({ runners: [] });
    const result = runSuite(root, [suite]);
    expect(result.status).toBe(78);
    expect(result.stderr).toContain(`[ENTORNO] Falta ${runner}`);
    expect(result.calls).toEqual([]);
  });

  test('backend ejecuta el runner con --experimental-vm-modules y la config de jest', () => {
    const root = fakeRepo();
    const result = runSuite(root, ['backend']);
    expect(result.status).toBe(0);
    expect(result.calls[0].args).toEqual(['--config', 'jest.config.js']);
  });

  test('reenvía los argumentos extra al runner (test:coverage, test:watch)', () => {
    const root = fakeRepo();
    const result = runSuite(root, ['backend', '--coverage', '-t', 'algo']);
    expect(result.status).toBe(0);
    expect(result.calls[0].args).toEqual(['--config', 'jest.config.js', '--coverage', '-t', 'algo']);
  });

  test('frontend llama a vitest run con la config del frontend', () => {
    const root = fakeRepo();
    runSuite(root, ['frontend']);
    expect(result => result).toBeDefined();
    const { calls } = runSuite(root, ['frontend']);
    expect(calls.at(-1).args).toEqual(['run', '--config', 'frontend/vite.config.js']);
  });

  test('los runners se ejecutan con Node 22', () => {
    const root = fakeRepo();
    const { calls } = runSuite(root, ['backend']);
    expect(calls[0].node.startsWith('22.')).toBe(true);
  });

  (otherNode ? test : test.skip)('con Node distinto de 22 usa node-22 del PATH', () => {
    const root = fakeRepo();
    const bin = tempDir('qa-bin-');
    writeFileSync(join(bin, 'node-22'), `#!/bin/sh\nexec "${node22}" "$@"\n`);
    chmodSync(join(bin, 'node-22'), 0o755);
    const result = runSuite(root, ['frontend'], { node: otherNode, path: `${bin}:/usr/bin:/bin` });
    expect(result.status).toBe(0);
    expect(result.calls[0].node.startsWith('22.')).toBe(true);
  });

  (otherNode ? test : test.skip)('con Node distinto de 22 y sin node-22 devuelve 78 con [ENTORNO]', () => {
    const root = fakeRepo();
    const emptyBin = tempDir('qa-empty-bin-');
    const result = runSuite(root, ['frontend'], { node: otherNode, path: emptyBin });
    expect(result.status).toBe(78);
    expect(result.stderr).toMatch(/\[ENTORNO\] Se requiere Node\.js 22\.x/);
    expect(result.calls).toEqual([]);
  });

  (otherNode ? test : test.skip)('si node-22 del PATH no es Node 22 devuelve 78', () => {
    const root = fakeRepo();
    const bin = tempDir('qa-bin-falso-');
    writeFileSync(join(bin, 'node-22'), `#!/bin/sh\nexec "${otherNode}" "$@"\n`);
    chmodSync(join(bin, 'node-22'), 0o755);
    const result = runSuite(root, ['frontend'], { node: otherNode, path: `${bin}:/usr/bin:/bin` });
    expect(result.status).toBe(78);
    expect(result.calls).toEqual([]);
  });

  (otherNode ? test : test.skip)('si node-22 del PATH no se puede ejecutar devuelve 78 y no 1', () => {
    const root = fakeRepo();
    const bin = tempDir('qa-bin-roto-');
    writeFileSync(join(bin, 'node-22'), '#!/bin/sh\nexit 0\n');
    chmodSync(join(bin, 'node-22'), 0o644);
    const result = runSuite(root, ['frontend'], { node: otherNode, path: bin });
    expect(result.status).toBe(78);
    expect(result.stderr).toContain('[ENTORNO]');
    expect(result.calls).toEqual([]);
  });
});

// Ejecuta el script `test` real de package.json con un `npm` falso que devuelve
// el código configurado para cada suite.
function runTestScript(codes) {
  const bin = tempDir('qa-npm-');
  const log = join(bin, 'calls.log');
  writeFileSync(
    join(bin, 'npm'),
    `#!/bin/sh\necho "$@" >> "${log}"\ncase "$2" in\n  test:backend) exit ${codes.backend} ;;\n  test:frontend) exit ${codes.frontend} ;;\nesac\nexit 99\n`
  );
  chmodSync(join(bin, 'npm'), 0o755);
  const result = spawnSync('/bin/sh', ['-c', testScript], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }
  });
  return { status: result.status, calls: readFileSync(log, 'utf8').trim().split('\n') };
}

describe('script test de package.json', () => {
  test.each([
    [0, 0, 0],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
    [2, 0, 1],
    [0, 130, 1],
    [78, 0, 78],
    [0, 78, 78],
    [78, 1, 78],
    [1, 78, 78],
    [78, 78, 78]
  ])('backend=%i frontend=%i → %i', (backend, frontend, expected) => {
    const { status, calls } = runTestScript({ backend, frontend });
    expect(status).toBe(expected);
    expect(calls).toEqual(['run test:backend', 'run test:frontend']);
  });
});

// Verifica con npm real que el código 78 llega intacto a través de `npm run`.
describe('npm propaga los códigos de las suites', () => {
  const npmAvailable = spawnSync('npm', ['--version'], { encoding: 'utf8' }).status === 0;

  (npmAvailable ? test : test.skip).each([
    [0, 0, 0],
    [3, 0, 1],
    [0, 78, 78],
    [78, 1, 78]
  ])('npm test con backend=%i frontend=%i termina en %i', (backend, frontend, expected) => {
    const root = tempDir('qa-npm-real-');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: 'qa-npm-real',
        version: '1.0.0',
        scripts: {
          'test:backend': `node -e "process.exit(${backend})"`,
          'test:frontend': `node -e "process.exit(${frontend})"`,
          test: testScript
        }
      })
    );
    const result = spawnSync('npm', ['test', '--silent'], { cwd: root, encoding: 'utf8' });
    expect(result.status).toBe(expected);
  });
});
