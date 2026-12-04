import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [suite, ...args] = process.argv.slice(2);
const backend = suite === 'backend';
const runner = backend ? 'jest' : 'vitest';
const check = fileURLToPath(new URL('./check-test-dependency.js', import.meta.url));

let node = process.versions.node.startsWith('22.') ? process.execPath : 'node-22';

function spawn(args) {
  return spawnSync(node, args, { stdio: 'inherit' });
}

function run(args) {
  const result = spawn(args);
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}

function runSuite() {
  let checkResult = spawn([check, runner]);
  if (checkResult.error?.code === 'ENOENT' && node === 'node-22') {
    node = process.execPath;
    checkResult = spawn([check, runner]);
  }
  if (checkResult.status === null) {
    console.error(`[ENTORNO] No se pudo ejecutar el chequeo de Node.js 22.x: ${checkResult.error?.message ?? checkResult.signal}.`);
    return 78;
  }
  const checkStatus = checkResult.status;
  if (checkStatus !== 0) return checkStatus;

  if (backend && run(['--test', 'backend/scripts/check-test-dependency.test.js']) !== 0) {
    return 1;
  }

  const runnerArgs = backend
    ? ['--experimental-vm-modules', 'node_modules/.bin/jest', '--config', 'jest.config.js']
    : ['node_modules/.bin/vitest', 'run', '--config', 'frontend/vite.config.js'];

  return run([...runnerArgs, ...args]) === 0 ? 0 : 1;
}

process.exitCode = runSuite();
