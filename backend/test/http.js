import { once } from 'node:events';
import jwt from 'jsonwebtoken';
import config from '../src/config/index.js';

export function tokenEstudiante(id, { secreto = config.jwtSecret, expiresIn = '5m' } = {}) {
  return jwt.sign({ tipo: 'estudiante', sub: id }, secreto, { expiresIn });
}

export async function iniciarHttp(app) {
  const servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const origen = `http://127.0.0.1:${servidor.address().port}`;

  return {
    async post(ruta, body, token) {
      const headers = { 'content-type': 'application/json' };
      if (token) headers.authorization = `Bearer ${token}`;
      const respuesta = await fetch(origen + ruta, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });
      return { estado: respuesta.status, cuerpo: await respuesta.json() };
    },
    cerrar() {
      return new Promise((resolve, reject) => {
        servidor.close(error => error ? reject(error) : resolve());
      });
    }
  };
}
