import { jest } from '@jest/globals';

export function crearRepoMock(metodos, defaults = {}) {
  return Object.fromEntries(metodos.map(metodo => [
    metodo,
    jest.fn(Object.hasOwn(defaults, metodo) ? defaults[metodo] : undefined)
  ]));
}
