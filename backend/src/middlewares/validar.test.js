import { expect, jest, test } from '@jest/globals';
import { validarCuerpo } from './validar.js';

const validar = validarCuerpo({ respuestas: { requerido: true, tipo: 'lista' } });

test.each([{}, { respuestas: 'A' }])('envía un error 400 para un cuerpo inválido %j', body => {
  const next = jest.fn();

  validar({ body }, {}, next);

  expect(next).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ estado: 400 }));
});

test('deja pasar un cuerpo válido', () => {
  const next = jest.fn();

  validar({ body: { respuestas: [] } }, {}, next);

  expect(next).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledWith();
});
