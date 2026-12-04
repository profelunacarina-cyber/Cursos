import { expect, jest, test } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaEstudiantesRepo = crearRepoMock(['obtener']);
const epjaCertificadosRepo = crearRepoMock(['aprobarYEmitir', 'recorrido', 'revocar']);

jest.unstable_mockModule('../repositories/epja-estudiantes.repo.js', () => ({ epjaEstudiantesRepo }));
jest.unstable_mockModule('../repositories/epja-certificados.repo.js', () => ({ epjaCertificadosRepo }));

const { epjaCertificadosService } = await import('./epja-certificados.service.js');

test('rechaza consultar el recorrido de un estudiante inexistente', async () => {
  epjaEstudiantesRepo.obtener.mockResolvedValueOnce(null);

  await expect(epjaCertificadosService.recorrido('4')).rejects.toMatchObject({ estado: 404 });
  expect(epjaCertificadosRepo.recorrido).not.toHaveBeenCalled();
});

test('emite el certificado y devuelve el recorrido actualizado', async () => {
  const recorrido = [{ moduloId: 8, certificado: { id: 23 } }];
  epjaCertificadosRepo.recorrido.mockResolvedValueOnce(recorrido);

  await expect(epjaCertificadosService.aprobarYEmitir('4', '8')).resolves.toEqual({ ok: true, recorrido });
  expect(epjaCertificadosRepo.aprobarYEmitir).toHaveBeenCalledWith(4, 8);
  expect(epjaCertificadosRepo.recorrido).toHaveBeenCalledWith(4);
});

test('devuelve 404 al revocar un certificado sin vigencia', async () => {
  epjaCertificadosRepo.revocar.mockResolvedValueOnce(false);

  await expect(epjaCertificadosService.revocar('23')).rejects.toMatchObject({ estado: 404 });
});
