import { accessSync, constants } from 'node:fs';

const runner = process.argv[2];
const executable = new URL(`../../node_modules/.bin/${runner}`, import.meta.url);

try {
  accessSync(executable, constants.X_OK);
} catch {
  console.error(`[ENTORNO] Falta ${runner} en node_modules/.bin o no es ejecutable. Ejecutá npm ci --include=dev con Node.js 22.`);
  process.exitCode = 78;
}

if (process.exitCode !== 78 && !process.versions.node.startsWith('22.')) {
  console.error(`[ENTORNO] Se requiere Node.js 22.x para correr los tests. Versión actual: ${process.versions.node}.`);
  process.exitCode = 78;
}
