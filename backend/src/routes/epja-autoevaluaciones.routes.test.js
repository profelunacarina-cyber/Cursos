import { jest } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';
import { estudiante, respuestas } from '../../test/fixtures/epja.js';
import { iniciarHttp, tokenEstudiante } from '../../test/http.js';
import config from '../config/index.js';

const alumno = estudiante();
const epjaEstudiantesRepo = crearRepoMock(['obtener']);
const epjaAutoevaluacionesService = { responder: jest.fn() };

jest.unstable_mockModule('../repositories/epja-estudiantes.repo.js', () => ({ epjaEstudiantesRepo }));
jest.unstable_mockModule('../services/epja-autoevaluaciones.service.js', () => ({ epjaAutoevaluacionesService }));

const { crearApp } = await import('../app.js');
const ruta = '/api/epja/alumno/modulos/8/autoevaluacion';

let http;

beforeAll(async () => {
  // La fábrica exige una URL. Los repositorios de esta ruta están simulados.
  const databaseUrl = config.databaseUrl;
  config.databaseUrl = 'postgres://test@127.0.0.1:1/test';
  try {
    http = await iniciarHttp(crearApp());
  } finally {
    config.databaseUrl = databaseUrl;
  }
});

afterAll(async () => {
  await http?.cerrar();
});

beforeEach(() => {
  epjaEstudiantesRepo.obtener.mockResolvedValue(alumno);
  epjaAutoevaluacionesService.responder.mockResolvedValue({ aciertos: 9, aprobado: true });
});

test.each([
  ['sin token', undefined],
  ['con token vencido', { expiresIn: -1 }],
  ['con firma inválida', { secreto: 'otro-secreto-de-prueba' }]
])('rechaza la entrega %s', async (_caso, opciones) => {
  const token = opciones && tokenEstudiante(alumno.id, opciones);

  const resultado = await http.post(ruta, { respuestas: respuestas() }, token);

  expect(resultado.estado).toBe(401);
  expect(epjaEstudiantesRepo.obtener).not.toHaveBeenCalled();
  expect(epjaAutoevaluacionesService.responder).not.toHaveBeenCalled();
});

test('rechaza la entrega cuando falta el secreto JWT', async () => {
  const token = tokenEstudiante(alumno.id);
  const secreto = config.jwtSecret;
  config.jwtSecret = '';
  try {
    expect((await http.post(ruta, { respuestas: respuestas() }, token)).estado).toBe(401);
    expect(epjaAutoevaluacionesService.responder).not.toHaveBeenCalled();
  } finally {
    config.jwtSecret = secreto;
  }
});

test('rechaza un cuerpo sin respuestas antes de llamar al servicio', async () => {
  const resultado = await http.post(ruta, {}, tokenEstudiante(alumno.id));

  expect(resultado).toEqual({ estado: 400, cuerpo: { error: '«respuestas» es obligatorio' } });
  expect(epjaAutoevaluacionesService.responder).not.toHaveBeenCalled();
});

test('registra la entrega y devuelve el resultado con 201', async () => {
  const cuerpo = { respuestas: respuestas() };

  const resultado = await http.post(ruta, cuerpo, tokenEstudiante(alumno.id));

  expect(resultado).toEqual({ estado: 201, cuerpo: { aciertos: 9, aprobado: true } });
  expect(epjaAutoevaluacionesService.responder).toHaveBeenCalledWith(alumno.id, 8, cuerpo);
});
