import { describe, expect, jest, test } from '@jest/globals';
import { crearRepoMock } from '../../test/mocks/repos.js';

const epjaMateriasRepo = crearRepoMock(['obtener'], { obtener: async () => ({ id: 2 }) });
const epjaModulosRepo = crearRepoMock(['crear', 'obtener', 'actualizar'], {
  crear: async modulo => modulo
});

jest.unstable_mockModule('../repositories/epja-materias.repo.js', () => ({ epjaMateriasRepo }));
jest.unstable_mockModule('../repositories/epja-modulos.repo.js', () => ({ epjaModulosRepo }));

const { epjaModulosService } = await import('./epja-modulos.service.js');

describe('epjaModulosService y contenido multimedia', () => {
  test('conserva videos de YouTube y enlaces a adjuntos al crear un módulo', async () => {
    const youtube = 'https://www.youtube.com/embed/dQw4w9WgXcQ';
    const archivo = '/api/epja/archivos/3f10a430-7b91-4ba7-8df4-3efcdac55a31';

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Clase con materiales',
      contenido: `<p><a href="${archivo}">Guía.pdf</a></p><iframe class="ql-video" src="${youtube}" frameborder="0" allowfullscreen></iframe>`
    });

    expect(creado.contenido).toContain(`href="${archivo}"`);
    expect(creado.contenido).toContain(`src="${youtube}"`);
  });

  test('conserva color de texto y resaltado aplicados desde el editor', async () => {

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Clase con consignas',
      contenido: '<p><span style="color: rgb(230, 0, 0); background-color: rgb(0, 255, 255);">Consigna 1:</span> Resolver la actividad.</p>'
    });

    expect(creado.contenido).toContain('color:rgb(230, 0, 0)');
    expect(creado.contenido).toContain('background-color:rgb(0, 255, 255)');
    expect(creado.contenido).toContain('Consigna 1:');
  });

  test('elimina otros estilos que no sean formatos seguros de texto', async () => {

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Clase segura',
      contenido: '<p><span style="position: fixed; left: 0; background-image: url(javascript:alert(1)); color: red;">Texto</span></p>'
    });

    expect(creado.contenido).toContain('Texto');
    expect(creado.contenido).not.toContain('position');
    expect(creado.contenido).not.toContain('background-image');
    expect(creado.contenido).not.toContain('javascript');
  });

  test('elimina la URL de iframes que no sean de YouTube', async () => {

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Contenido inseguro',
      contenido: '<iframe src="https://sitio-malicioso.example/video"></iframe><script>alert(1)</script>'
    });

    expect(creado.contenido).not.toContain('sitio-malicioso');
    expect(creado.contenido).not.toContain('<script');
  });

  test('conserva la tarjeta de preview de un archivo y elimina atributos inseguros', async () => {
    const archivo = '/api/epja/archivos/3f10a430-7b91-4ba7-8df4-3efcdac55a31';

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Clase con preview',
      contenido: `<figure class="ql-attachment" data-url="${archivo}" data-name="Guía.pdf" data-type="application/pdf" data-size="2048" data-media-align="right" data-media-layout="medium" onclick="alert(1)"><a class="attachment-card" href="${archivo}"><span class="attachment-visual">PDF</span><span class="attachment-info"><strong>Guía.pdf</strong><small>PDF · 2 KB</small></span><span class="attachment-action">Descargar</span></a></figure>`
    });

    expect(creado.contenido).toContain('class="ql-attachment"');
    expect(creado.contenido).toContain('data-type="application/pdf"');
    expect(creado.contenido).toContain('data-media-align="right"');
    expect(creado.contenido).toContain('data-media-layout="medium"');
    expect(creado.contenido).toContain('class="attachment-card"');
    expect(creado.contenido).not.toContain('onclick');
  });

  test('conserva posición y tamaño de una preview de YouTube', async () => {
    const youtube = 'https://www.youtube.com/embed/dQw4w9WgXcQ';

    const creado = await epjaModulosService.crear(2, {
      titulo: 'Video posicionado',
      contenido: `<figure class="ql-youtube" data-src="${youtube}" data-media-align="left" data-media-layout="compact"><iframe class="ql-video" src="${youtube}" frameborder="0" allowfullscreen title="Video de YouTube"></iframe><span class="media-select-handle">Mover o ajustar video</span></figure>`
    });

    expect(creado.contenido).toContain('class="ql-youtube"');
    expect(creado.contenido).toContain('data-media-align="left"');
    expect(creado.contenido).toContain('data-media-layout="compact"');
    expect(creado.contenido).toContain(`src="${youtube}"`);
  });
});
