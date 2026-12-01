import { accessSync, constants } from 'node:fs';

const runner = process.argv[2];
const executable = new URL(`../../node_modules/.bin/${runner}`, import.meta.url);

try {
  accessSync(executable, constants.X_OK);
} catch {
  console.error(`Falta ${runner} en node_modules/.bin. Ejecutá npm ci --include=dev con Node.js 22.`);
  process.exitCode = 1;
}
