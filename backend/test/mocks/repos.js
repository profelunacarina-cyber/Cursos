import { jest } from '@jest/globals';

export function crearRepoMock(metodos) {
  return Object.fromEntries(metodos.map(metodo => [metodo, jest.fn()]));
}
