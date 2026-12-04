import { afterAll, beforeAll, expect, test } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';
import config from '../config/index.js';
import { getPool } from '../db/pool.js';
import { respuestas } from '../../test/fixtures/epja.js';
import { epjaAutoevaluacionesRepo } from './epja-autoevaluaciones.repo.js';

const migraciones = new URL('../../db/migrations/', import.meta.url);
const esquema = `epja_test_${randomUUID().replaceAll('-', '')}`;
let admin;
let pool;
let esquemaCreado = false;
let estudianteId;
let moduloId;

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) {
    throw new Error('Definí TEST_DATABASE_URL con la URL de un Postgres de prueba');
  }
  const url = new URL(process.env.TEST_DATABASE_URL);
  admin = new pg.Client({ connectionString: url.href });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  url.searchParams.set('options', `-c search_path=${esquema}`);
  config.databaseUrl = url.href;
  pool = getPool();
  const archivos = await readdir(migraciones);
  for (const archivo of archivos.filter(nombre => /^0(08|09|10|11|12|13|18)_.*\.up\.sql$/.test(nombre)).sort()) {
    await pool.query(await readFile(new URL(archivo, migraciones), 'utf8'));
  }

  const materia = await pool.query("INSERT INTO epja_materias (codigo, nombre) VALUES ('tdd', 'Materia') RETURNING id");
  const materiaId = materia.rows[0].id;
  const estudiante = await pool.query(
    "INSERT INTO epja_estudiantes (dni, nombre, apellido, password_hash) VALUES ('12345678', 'Ana', 'Pérez', 'test') RETURNING id"
  );
  estudianteId = estudiante.rows[0].id;
  const modulo = await pool.query(
    "INSERT INTO epja_modulos (materia_id, titulo, publicado) VALUES ($1, 'Módulo', true) RETURNING id", [materiaId]
  );
  moduloId = modulo.rows[0].id;
  await pool.query(
    'INSERT INTO epja_estudiantes_materias (estudiante_id, materia_id) VALUES ($1, $2)', [estudianteId, materiaId]
  );
}, 15000);

afterAll(async () => {
  try {
    await pool?.end();
    if (esquemaCreado) await admin.query(`DROP SCHEMA ${esquema} CASCADE`);
  } finally {
    await admin?.end();
  }
});

test('dos intentos aprobados conservan el mismo certificado automático', async () => {
  const datos = {
    estudianteId, moduloId, aciertos: 9, total: 15, porcentaje: 60, aprobado: true,
    respuestas: respuestas().map(respuesta => ({ ...respuesta, correcta: respuesta.opcion === 0 })),
    certificadoAutomatico: true
  };

  const [primero, segundo] = await Promise.all([
    epjaAutoevaluacionesRepo.registrarIntento(datos),
    epjaAutoevaluacionesRepo.registrarIntento(datos)
  ]);

  expect(primero.id).not.toBe(segundo.id);
  expect(primero.certificado).toEqual(expect.objectContaining({ id: expect.any(Number) }));
  expect(segundo.certificado).toEqual(primero.certificado);
  await expect(epjaAutoevaluacionesRepo.estado(estudianteId, moduloId)).resolves.toMatchObject({
    intentos: 2, mejorPorcentaje: 60, certificado: primero.certificado
  });
  const { rows } = await pool.query('SELECT completado, aprobado FROM epja_progreso_modulos');
  expect(rows).toEqual([{ completado: true, aprobado: true }]);
});
