import { describe, expect, jest, test } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaMateriasRepo = crearRepoMock(['obtenerPorCodigo', 'crear', 'obtener', 'actualizar']);

jest.unstable_mockModule('../repositories/epja-materias.repo.js', () => ({ epjaMateriasRepo }));

const { epjaMateriasService } = await import('./epja-materias.service.js');

describe('epjaMateriasService y campos compartidos', () => {
  test('crea otra materia dentro de FO II con un código interno distinto', async () => {
    epjaMateriasRepo.obtenerPorCodigo.mockResolvedValueOnce(null);
    epjaMateriasRepo.crear.mockImplementationOnce(async materia => materia);

    const materia = await epjaMateriasService.crear({
      campo: 'FO II',
      nombre: 'Administración y liquidación de sueldos'
    });

    expect(materia.campo).toBe('foii');
    expect(materia.codigo).toBe('foiiadministracionyliquidaciondesueldos');
    expect(epjaMateriasRepo.crear).toHaveBeenCalledWith(expect.objectContaining({
      campo: 'foii',
      nombre: 'Administración y liquidación de sueldos'
    }));
  });

  test('permite cambiar el campo visible sin alterar el código interno', async () => {
    epjaMateriasRepo.obtener.mockResolvedValueOnce({
      id: 4,
      codigo: 'materia-interna',
      campo: 'foi',
      nombre: 'Materia',
      descripcion: '',
      color: '#2E5638',
      orden: 4,
      activa: true
    });
    epjaMateriasRepo.actualizar.mockImplementationOnce(async (_id, materia) => materia);

    const materia = await epjaMateriasService.actualizar(4, { campo: 'FO II', nombre: 'Materia' });

    expect(materia.campo).toBe('foii');
  });
});
