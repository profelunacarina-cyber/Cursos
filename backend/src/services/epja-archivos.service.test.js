import { describe, expect, jest, test } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaArchivosRepo = crearRepoMock(['crear', 'obtener'], {
  crear: async archivo => archivo
});

jest.unstable_mockModule('../repositories/epja-archivos.repo.js', () => ({ epjaArchivosRepo }));

const { epjaArchivosService, MAX_ARCHIVO_BYTES } = await import('./epja-archivos.service.js');

describe('epjaArchivosService', () => {
  test('guarda un archivo permitido y limpia su nombre', async () => {
    const guardado = await epjaArchivosService.crear({
      nombre: encodeURIComponent('../Guía de trabajo.pdf'),
      tipoMime: 'application/pdf',
      contenido: Buffer.from('pdf')
    });

    expect(guardado.nombre).toBe('.._Guía de trabajo.pdf');
    expect(guardado.tipoMime).toBe('application/pdf');
    expect(guardado.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('rechaza archivos demasiado grandes', async () => {
    await expect(epjaArchivosService.crear({
      nombre: 'grande.pdf',
      tipoMime: 'application/pdf',
      contenido: Buffer.alloc(MAX_ARCHIVO_BYTES + 1)
    })).rejects.toMatchObject({ estado: 413 });
  });

  test('deduce el tipo para extensiones conocidas si el navegador no lo informa', async () => {
    const guardado = await epjaArchivosService.crear({
      nombre: 'actividad.docx',
      tipoMime: 'application/octet-stream',
      contenido: Buffer.from('docx')
    });

    expect(guardado.tipoMime).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  });
});
