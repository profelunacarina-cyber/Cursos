import { jest } from '@jest/globals';
import { moduloEvaluable, respuestas } from '../../test/fixtures/epja.js';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaModulosRepo = crearRepoMock(['obtenerParaEstudiante']);
const epjaAutoevaluacionesRepo = crearRepoMock(['registrarIntento']);

jest.unstable_mockModule('../repositories/epja-modulos.repo.js', () => ({ epjaModulosRepo }));
jest.unstable_mockModule('../repositories/epja-autoevaluaciones.repo.js', () => ({ epjaAutoevaluacionesRepo }));

const { epjaAutoevaluacionesService } = await import('./epja-autoevaluaciones.service.js');

describe('epjaAutoevaluacionesService', () => {
  beforeEach(() => {
    epjaModulosRepo.obtenerParaEstudiante.mockResolvedValue(moduloEvaluable());
    epjaAutoevaluacionesRepo.registrarIntento.mockResolvedValue({ id: 23, creadoEn: new Date(), certificado: null });
  });

  test('aprueba exactamente con 9 respuestas correctas de 15', async () => {
    const resultado = await epjaAutoevaluacionesService.responder(4, 8, { respuestas: respuestas() });

    expect(resultado).toMatchObject({ aciertos: 9, total: 15, porcentaje: 60, aprobado: true });
    expect(epjaAutoevaluacionesRepo.registrarIntento).toHaveBeenCalledWith(expect.objectContaining({
      estudianteId: 4,
      moduloId: 8,
      aprobado: true,
      certificadoAutomatico: false
    }));
  });

  test('solicita emisión automática cuando el módulo así lo indica', async () => {
    epjaModulosRepo.obtenerParaEstudiante.mockResolvedValue(moduloEvaluable({ certificadoModo: 'automatico' }));

    await epjaAutoevaluacionesService.responder(4, 8, { respuestas: respuestas() });

    expect(epjaAutoevaluacionesRepo.registrarIntento).toHaveBeenCalledWith(expect.objectContaining({ certificadoAutomatico: true }));
  });

  test('rechaza una entrega incompleta sin guardar un intento', async () => {
    await expect(epjaAutoevaluacionesService.responder(4, 8, { respuestas: respuestas(9, 14) }))
      .rejects.toMatchObject({ estado: 400, message: 'Respondé las 15 preguntas antes de entregar' });
    expect(epjaAutoevaluacionesRepo.registrarIntento).not.toHaveBeenCalled();
  });

  test.each([
    [8, 53, false],
    [15, 100, true]
  ])('califica %i respuestas correctas', async (aciertos, porcentaje, aprobado) => {

    await expect(epjaAutoevaluacionesService.responder(4, 8, { respuestas: respuestas(aciertos) }))
      .resolves.toMatchObject({ aciertos, porcentaje, aprobado });
  });

  test.each([
    ['pregunta duplicada', { preguntaId: 'p-2' }],
    ['opción fuera de rango', { opcion: 2 }],
    ['pregunta inexistente', { preguntaId: 'otra' }]
  ])('rechaza una entrega con %s sin guardar el intento', async (_caso, cambio) => {
    const entrega = respuestas();
    Object.assign(entrega[0], cambio);

    await expect(epjaAutoevaluacionesService.responder(4, 8, { respuestas: entrega }))
      .rejects.toMatchObject({ estado: 400 });
    expect(epjaAutoevaluacionesRepo.registrarIntento).not.toHaveBeenCalled();
  });

  test.each([
    ['inactiva', moduloEvaluable({ activo: false }), 409],
    ['sin acceso al módulo', null, 404]
  ])('rechaza la autoevaluación %s sin guardar el intento', async (_caso, modulo, estado) => {
    epjaModulosRepo.obtenerParaEstudiante.mockResolvedValue(modulo);

    await expect(epjaAutoevaluacionesService.responder(4, 8, { respuestas: respuestas() }))
      .rejects.toMatchObject({ estado });
    expect(epjaModulosRepo.obtenerParaEstudiante).toHaveBeenCalledWith(8, 4);
    expect(epjaAutoevaluacionesRepo.registrarIntento).not.toHaveBeenCalled();
  });
});
