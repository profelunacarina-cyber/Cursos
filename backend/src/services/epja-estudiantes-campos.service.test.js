import { describe, expect, jest, test } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaEstudiantesRepo = crearRepoMock(['obtener', 'asignarMaterias']);
const epjaMateriasRepo = crearRepoMock(['listar']);

jest.unstable_mockModule('../repositories/epja-estudiantes.repo.js', () => ({ epjaEstudiantesRepo }));
jest.unstable_mockModule('../repositories/epja-materias.repo.js', () => ({ epjaMateriasRepo }));

const { epjaEstudiantesService } = await import('./epja-estudiantes.service.js');

describe('asignación de materias por campo', () => {
  test('asignar FO II habilita sus tres materias', async () => {
    epjaEstudiantesRepo.obtener.mockResolvedValueOnce({ id: 7 });
    epjaMateriasRepo.listar.mockResolvedValueOnce([
      { id: 1, codigo: 'foi', campo: 'foi' },
      { id: 2, codigo: 'foii', campo: 'foii' },
      { id: 3, codigo: 'foiiadministracionsueldos', campo: 'foii' },
      { id: 4, codigo: 'foiieconomiasocial', campo: 'foii' }
    ]);
    epjaEstudiantesRepo.asignarMaterias.mockResolvedValueOnce({ id: 7, materias: ['foii'] });

    await epjaEstudiantesService.asignarMaterias(7, ['FO II']);

    expect(epjaEstudiantesRepo.asignarMaterias).toHaveBeenCalledWith(7, [2, 3, 4]);
  });
});
