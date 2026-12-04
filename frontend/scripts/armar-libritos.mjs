#!/usr/bin/env node
// Arma los libritos públicos de "Diario de Finanzas" a partir de los originales de Carina.
//
// Los originales (frontend/finanzas-originales/*.html) están diseñados como láminas de
// 1080×1920 px con estilos en línea. Achicadas a un celular, el texto quedaba en 9-11 px.
// Este script toma cada lámina y la reescribe en unidades relativas al ancho (--u), con
// un piso de tamaño para la letra, para que el texto nunca baje de 16 px y la lámina crezca
// a lo alto si hace falta. Las placas se leen con el lector compartido (lector.js / lector.css).
//
// Uso: node frontend/scripts/armar-libritos.mjs
// Para sumar un librito nuevo: copiá su HTML a frontend/finanzas-originales/<id>.html,
// agregalo a LIBRITOS y volvé a correr el script.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = join(raiz, 'finanzas-originales');
const DESTINO = join(raiz, 'public', 'finanzas');

const LIBRITOS = [
  // Ocre sobre verde no llega al contraste mínimo en la bajada de la tapa: un ocre más claro.
  { id: 'ahorro', reemplazos: [['color: #DEA23B">Ahorrar', 'color: #F3D088">Ahorrar']] },
  // El verde azulado no es de la paleta: va un terracota profundo, que deja leer el texto crema.
  { id: 'gastos', colores: { '#3A7680': '#A84E33' } },
  { id: 'deudas' }
];

// Texto terracota sobre crema: un tono más oscuro para que se lea (5,7:1 en lugar de 4:1).
const TEXTO_TERRACOTA = [/(^|[;\s"])color: #BE5A3C/gi, '$1color: #9E4329'];

// Piso de la letra: el cuerpo (34 px en la lámina) nunca baja de 17 px; los títulos
// crecen más despacio para que entren en el arco.
function pisoLetra(n) {
  if (n <= 30) return +(n * 0.533).toFixed(1);
  return +(16 + (n - 30) * 0.22).toFixed(1);
}

const u = n => `calc(var(--u) * ${n})`;

function convertirValor(prop, valor) {
  if (prop === 'white-space' && valor.trim() === 'nowrap') return null;
  if (!/\d(\.\d+)?px/.test(valor)) return [prop, valor];
  if (prop === 'font-size') {
    const n = parseFloat(valor);
    return [prop, `max(${u(n)}, ${pisoLetra(n)}px)`];
  }
  if (prop === 'width' || prop === 'height') {
    const n = parseFloat(valor);
    // Las alturas fijas pasan a mínimas: si la letra crece, la caja la acompaña.
    const nombre = prop === 'height' ? 'min-height' : prop;
    // Columnas y círculos chicos tienen piso (para que entren los números); las cajas grandes escalan.
    return [nombre, n < 200 ? `max(${u(n)}, ${+(n * 0.45).toFixed(1)}px)` : u(n)];
  }
  const esBorde = prop.startsWith('border') && !prop.includes('radius');
  return [prop, valor.replace(/(\d+(?:\.\d+)?)px/g, (_, num) => {
    const n = parseFloat(num);
    if (n === 0) return '0';
    return esBorde ? `max(1px, ${u(n)})` : u(n);
  })];
}

function convertirEstilo(estilo, esRaiz) {
  // Con el piso de letra, los textos medianos quedan más grandes que en la lámina: interlineado mínimo 1,3.
  const letra = parseFloat((estilo.match(/font-size:\s*([\d.]+)px/) || [])[1]);
  return estilo.split(';').map(d => d.trim()).filter(Boolean).map(decl => {
    if (letra < 70 && /^line-height:\s*1\.[0-2]\d*$/.test(decl)) return 'line-height: 1.3';
    const i = decl.indexOf(':');
    const prop = decl.slice(0, i).trim().toLowerCase();
    const valor = decl.slice(i + 1).trim();
    if (esRaiz && prop === 'width') return 'width: 100%';
    if (esRaiz && prop === 'height') return `min-height: ${u(1920)}`;
    if (esRaiz && prop === 'overflow') return null;
    const r = convertirValor(prop, valor);
    return r && `${r[0]}: ${r[1]}`;
  }).filter(Boolean).join('; ');
}

// Devuelve el <div> balanceado que empieza en `desde`.
function divBalanceado(html, desde) {
  const re = /<div\b|<\/div>/g;
  re.lastIndex = desde;
  let nivel = 0, m;
  while ((m = re.exec(html))) {
    nivel += m[0] === '</div>' ? -1 : 1;
    if (nivel === 0) return html.slice(desde, m.index + 6);
  }
  throw new Error('div sin cerrar');
}

const escapar = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function armar({ id, colores = {}, reemplazos = [] }) {
  const fuente = readFileSync(join(ORIGEN, `${id}.html`), 'utf8');
  const tituloCompleto = fuente.match(/<title>([^<]*)<\/title>/)[1].trim();
  const titulo = tituloCompleto.replace(/^Finanzas al toque\s*—\s*/, '');

  const secciones = [...fuente.matchAll(/<section class="page"[^>]*aria-label="Página ([^"]+)"[^>]*>/g)];
  if (!secciones.length) throw new Error(`${id}: no encontré placas`);
  const totalPlacas = secciones.length - 2;

  const placas = secciones.map((s, i) => {
    const inicio = fuente.indexOf('<div style=', fuente.indexOf('class="inner"', s.index));
    let lienzo = divBalanceado(fuente, inicio);
    let primero = true;
    lienzo = lienzo.replace(/style="([^"]*)"/g, (_, estilo) => {
      const r = `style="${convertirEstilo(estilo, primero)}"`;
      primero = false;
      return r;
    });
    for (const [de, a] of Object.entries(colores)) lienzo = lienzo.replace(new RegExp(de, 'gi'), a);
    for (const [de, a] of reemplazos) lienzo = lienzo.split(de).join(a);
    lienzo = lienzo.replace(...TEXTO_TERRACOTA);
    // Una sola forma de contar: "8 placas" y "Placa N de 8".
    lienzo = lienzo.replace(/>\s*(\d+) estados\s*</g, '>$1 placas<')
      .replace(/>\s*(\d+) \/ (\d+)\s*</g, '>$1 de $2<');
    const etiqueta = s[1];
    if (etiqueta === 'Carátula') {
      // El índice de la tapa se puede tocar para ir directo a cada placa.
      lienzo = lienzo.replace(
        /<div style="([^"]*border-bottom[^"]*)">\s*<span style="([^"]*)">(\d+)<\/span>\s*<span style="([^"]*)">([^<]*)<\/span>\s*<\/div>/g,
        (_, eFila, eNum, n, eTexto, texto) =>
          `<button type="button" class="ir-placa" data-placa="${n}" style="${eFila}"><span style="${eNum}">${n}</span><span style="${eTexto}">${texto.trim()}</span></button>`
      );
    }
    const nombre = etiqueta === 'Carátula' ? 'Tapa' : etiqueta === 'Contratapa' ? 'Contratapa' : `Placa ${etiqueta} de ${totalPlacas}`;
    return `<article class="placa" id="placa-${i}" data-nombre="${nombre}" aria-label="${nombre}"${i ? ' hidden' : ''}>\n${lienzo}\n</article>`;
  });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(tituloCompleto)}</title>
<!-- Generado por frontend/scripts/armar-libritos.mjs desde frontend/finanzas-originales/${id}.html. No editar a mano. -->
<link rel="stylesheet" href="/assets/fonts/fuentes.css">
<link rel="stylesheet" href="/finanzas/lector.css">
</head>
<body>
<main class="lector" data-librito="${id}" data-titulo="${escapar(titulo)}">
<h1 class="solo-lectores">${escapar(tituloCompleto)}</h1>
<p class="retomar" hidden><span></span> <button type="button" class="retomar-ir">Seguir ahí</button></p>
<div class="escenario" id="escenario" tabindex="-1">
${placas.join('\n')}
</div>
<nav class="controles" aria-label="Pasar de placa">
<button type="button" id="anterior" aria-label="Placa anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
<p id="cuenta" aria-live="polite">Tapa</p>
<button type="button" id="siguiente" aria-label="Placa siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
<div class="pie"><p class="pista">Deslizá a los costados o usá las flechas.</p>
<button type="button" id="sonido" class="sonido" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="onda" d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>Sonido</button></div>
</nav>
</main>
<script src="/finanzas/lector.js"></script>
<script src="/accesibilidad/lector-voz.js" defer></script>
</body>
</html>
`;
  writeFileSync(join(DESTINO, `${id}.html`), html);
  console.log(`✓ ${id}.html · ${secciones.length} láminas · "${titulo}"`);
}

LIBRITOS.forEach(armar);
