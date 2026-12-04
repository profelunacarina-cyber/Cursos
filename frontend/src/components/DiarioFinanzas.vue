<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, ExternalLink } from '@primeicons/vue';

const props = defineProps({ libro: { type: String, default: '' } });

const libritos = [
  {
    id: 'ahorro',
    titulo: 'Ahorrar en Argentina: ¿se puede?',
    corto: 'Ahorro',
    resumen: 'Por qué la plata quieta pierde, cómo leer lo que paga un plazo fijo y por qué ahorrar con otros también vale.',
    temas: 'inflación, plazo fijo, ahorro con otros',
    tapa: { fondo: 'var(--crema)', arco: 'var(--verde)', titulo: 'var(--crema)', renglon: 'var(--verde)' }
  },
  {
    id: 'gastos',
    titulo: 'Gastos: ¿dónde se va la plata?',
    corto: 'Gastos',
    resumen: 'Fuga o falta, los gastos hormiga sumados, las suscripciones que no ves, las cuotas que se apilan y la canasta básica.',
    temas: 'anotar los gastos, cuotas, canasta básica, comprar juntos',
    tapa: { fondo: 'var(--tinta)', arco: '#A84E33', titulo: 'var(--crema)', renglon: 'var(--crema)' }
  },
  {
    id: 'deudas',
    titulo: 'Deudas: ¿cómo salir?',
    corto: 'Deudas',
    resumen: 'Cuánto cuesta de verdad una deuda, qué pasa si pagás el mínimo, cuál conviene cancelar primero y cómo negociar.',
    temas: 'costo financiero total (CFT), tarjeta de crédito, negociar deudas',
    tapa: { fondo: 'var(--verde)', arco: 'var(--crema)', titulo: 'var(--verde)', renglon: 'var(--crema)' }
  }
];
const PLACAS = 8;

const partes = computed(() => props.libro.split('/'));
const actual = computed(() => libritos.find(l => l.id === partes.value[0]) || null);
const pedidoInexistente = computed(() => Boolean(props.libro) && !actual.value);
const siguienteLibrito = computed(() => {
  if (!actual.value) return null;
  const i = libritos.indexOf(actual.value);
  return libritos[(i + 1) % libritos.length];
});

// --- Lector -------------------------------------------------------------
const src = ref('');
const cargado = ref(false);
const demora = ref(false);
const terminado = ref(false);
const marco = ref(null);
let relojDemora = null;
let ultimoAbierto = null;

function abrir() {
  const placa = parseInt(partes.value[1], 10);
  src.value = `/finanzas/${actual.value.id}.html${placa > 0 ? `#${placa}` : ''}`;
  cargado.value = false;
  demora.value = false;
  terminado.value = false;
  clearTimeout(relojDemora);
  relojDemora = setTimeout(() => { if (!cargado.value) demora.value = true; }, 8000);
  ultimoAbierto = actual.value.id;
  window.scrollTo(0, 0);
}

function alCargar() {
  cargado.value = true;
  clearTimeout(relojDemora);
  marco.value?.focus();
}

function enviarAlLibrito(datos) {
  marco.value?.contentWindow?.postMessage({ fuente: 'finanzas-sitio', ...datos }, location.origin);
}

function alMensaje(e) {
  if (e.origin !== location.origin || e.data?.fuente !== 'finanzas' || e.data.librito !== actual.value?.id) return;
  const { placa, fin } = e.data;
  const hash = placa > 0 ? `#finanzas/${actual.value.id}/${placa}` : `#finanzas/${actual.value.id}`;
  if (location.hash !== hash) history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
  if (fin) terminado.value = true;
}

// Las flechas del teclado pasan de placa aunque el foco esté fuera del librito.
function alTecla(e) {
  if (!actual.value || e.altKey || e.ctrlKey || e.metaKey) return;
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  e.preventDefault();
  enviarAlLibrito({ tecla: e.key });
}

const compartir = computed(() => {
  if (!actual.value) return '';
  const texto = `“${actual.value.titulo}”, un librito de Finanzas al toque, gratis en profeluna.ar: ${location.origin}/#finanzas/${actual.value.id}`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
});

// --- Biblioteca -----------------------------------------------------------
const progreso = ref({});
function leerProgreso() {
  const p = {};
  for (const l of libritos) {
    let i = NaN;
    try { i = parseInt(localStorage.getItem(`finanzas:${l.id}`), 10); } catch { /* sin almacenamiento */ }
    if (i > PLACAS) p[l.id] = 'Ya lo terminaste';
    else if (i > 0) p[l.id] = `Vas por la placa ${i} de ${PLACAS}`;
  }
  progreso.value = p;
}

async function volverAlEstante() {
  leerProgreso();
  if (!ultimoAbierto) return;
  const id = ultimoAbierto;
  ultimoAbierto = null;
  await nextTick();
  const enlace = document.querySelector(`[data-librito="${id}"]`);
  enlace?.scrollIntoView({ block: 'center' });
  enlace?.focus({ preventScroll: true });
}

watch(() => actual.value?.id, (id, anterior) => {
  if (id) {
    abrir();
  } else {
    src.value = '';
    if (anterior) volverAlEstante();
  }
});
watch(() => partes.value[1], placa => {
  if (actual.value && cargado.value) enviarAlLibrito({ placa: parseInt(placa, 10) || 0 });
});

onMounted(() => {
  addEventListener('message', alMensaje);
  addEventListener('keydown', alTecla);
  if (actual.value) abrir();
  else leerProgreso();
});
onUnmounted(() => {
  removeEventListener('message', alMensaje);
  removeEventListener('keydown', alTecla);
  clearTimeout(relojDemora);
});
</script>

<template>
  <section v-if="actual" class="lector-sitio" :aria-label="`Librito: ${actual.titulo}`">
    <div class="lector-barra">
      <a class="lector-volver" href="#finanzas"><ArrowLeft :size="18" aria-hidden="true" /> Libritos</a>
      <h1>{{ actual.titulo }}</h1>
      <a class="lector-abrir" :href="`/finanzas/${actual.id}.html`" target="_blank" rel="noopener" aria-label="Abrir solo el librito, en otra pestaña">
        <span>Abrir solo el librito</span> <ExternalLink :size="16" aria-hidden="true" />
      </a>
    </div>
    <p v-if="terminado" class="lector-fin">
      <span>¡Terminaste este librito!</span>
      <a :href="`#finanzas/${siguienteLibrito.id}`">Seguí con {{ siguienteLibrito.corto }} <ArrowRight :size="14" aria-hidden="true" /></a>
      <a :href="compartir" target="_blank" rel="noopener">Compartir por WhatsApp</a>
    </p>
    <div class="lector-marco">
      <iframe ref="marco" :src="src" :title="`Librito: ${actual.titulo}`" @load="alCargar"></iframe>
      <div v-if="!cargado" class="lector-cargando" role="status">
        <p>Cargando el librito…</p>
        <p v-if="demora">Está tardando más de lo normal. <a :href="`/finanzas/${actual.id}.html`">Abrilo solo acá</a>.</p>
      </div>
    </div>
  </section>

  <div v-else class="estante-pagina">
    <header class="estante-cabeza">
      <h1>Diario de <em>Finanzas</em></h1>
      <p>Curso express, gratis y sin registrarte: tres libritos de ocho placas cortitas, con números reales de la Argentina de hoy. Se leen desde el celular, al toque.</p>
    </header>

    <p v-if="pedidoInexistente" class="estante-aviso" role="status">No encontramos ese librito. Acá están todos.</p>

    <ul class="estante" aria-label="Libritos">
      <li v-for="l in libritos" :key="l.id">
        <a class="libro" :href="`#finanzas/${l.id}`" :data-librito="l.id">
          <div class="libro-tapa" :class="{ clara: l.tapa.fondo === 'var(--crema)' }" :style="{ '--fondo': l.tapa.fondo, '--arco': l.tapa.arco, '--titulo': l.tapa.titulo, '--renglon': l.tapa.renglon }" aria-hidden="true">
            <div class="libro-arco">
              <strong>Finanzas al toque</strong>
            </div>
            <ol class="libro-renglones"><li v-for="n in 5" :key="n"></li></ol>
          </div>
          <h2>{{ l.titulo }}</h2>
          <p class="libro-resumen">{{ l.resumen }}</p>
          <p class="libro-temas">Temas: {{ l.temas }}.</p>
          <p v-if="progreso[l.id]" class="libro-progreso">{{ progreso[l.id] }}</p>
          <span class="libro-leer">{{ progreso[l.id] && progreso[l.id] !== 'Ya lo terminaste' ? 'Seguir leyendo' : 'Leer el librito' }} <ArrowRight :size="16" aria-hidden="true" /></span>
        </a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* --- Biblioteca --- */
.estante-pagina { max-width:1080px; margin:0 auto; padding:clamp(40px, 7vw, 80px) clamp(20px, 4vw, 40px) clamp(56px, 8vw, 96px); }
.estante-cabeza { max-width:680px; margin:0 auto clamp(32px, 5vw, 56px); text-align:center; }
.estante-cabeza h1 { margin:0 0 16px; font:700 clamp(40px, 7vw, 64px)/1.05 Fraunces, serif; letter-spacing:-0.01em; }
.estante-cabeza em { color:var(--terracota); font-style:normal; }
.estante-cabeza p { margin:0 auto; max-width:56ch; color:#4F4A42; font-size:18px; line-height:1.6; text-wrap:pretty; }
.estante-aviso { max-width:560px; margin:0 auto 28px; padding:12px 18px; border:1px solid #E3B9A9; border-radius:12px; background:#FBEDE6; color:#8A3A22; text-align:center; font-weight:600; }

.estante { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:clamp(36px, 5vw, 48px) clamp(24px, 4vw, 40px); }
.libro { display:flex; flex-direction:column; height:100%; color:inherit; text-decoration:none; border-radius:16px; outline-offset:6px; }
.libro:focus-visible { outline:3px solid var(--ocre); }

.libro-tapa { position:relative; aspect-ratio:4 / 5; padding:9% 10% 0; border-radius:10px; background:var(--fondo); box-shadow:0 12px 28px rgba(42,39,35,.16), 0 2px 6px rgba(42,39,35,.08); overflow:hidden; transition:transform 260ms cubic-bezier(.16,1,.3,1), box-shadow 260ms cubic-bezier(.16,1,.3,1); }
.libro-tapa::after { content:""; position:absolute; inset:0 auto 0 0; width:7%; background:linear-gradient(90deg, rgba(0,0,0,.16), rgba(0,0,0,0)); }
.libro:hover .libro-tapa, .libro:focus-visible .libro-tapa { transform:translateY(-4px) rotate(-0.6deg); box-shadow:0 20px 36px rgba(42,39,35,.2), 0 4px 10px rgba(42,39,35,.1); }
.libro-arco { display:flex; flex-direction:column; align-items:center; justify-content:flex-end; gap:6px; min-height:58%; padding:30% 8% 9%; border-radius:999px 999px 14px 14px; background:var(--arco); text-align:center; }
.libro-arco strong { font:700 clamp(24px, 2.6vw, 30px)/1 Fraunces, serif; color:var(--titulo); }
.libro-renglones { list-style:none; margin:9% 0 0; padding:0; display:grid; gap:9px; }
.libro-renglones li { height:6px; border-radius:3px; background:var(--renglon); opacity:.22; }
.libro-renglones li:nth-child(odd) { width:82%; }
.libro-tapa.clara { box-shadow:inset 0 0 0 1px var(--borde), 0 12px 28px rgba(42,39,35,.12); }

.libro h2 { margin:22px 0 8px; font:700 25px/1.15 Fraunces, serif; text-wrap:balance; }
.libro-resumen { margin:0 0 10px; color:#4F4A42; font-size:16px; line-height:1.55; text-wrap:pretty; }
.libro-temas { margin:0 0 14px; color:#5D5850; font-size:15px; line-height:1.5; text-wrap:pretty; }
.libro-progreso { margin:0 0 12px; color:var(--verde); font-size:15px; font-weight:600; }
.libro-leer { display:inline-flex; align-items:center; gap:8px; align-self:flex-start; min-height:48px; margin-top:auto; padding:0 22px; border-radius:999px; background:var(--verde); color:var(--crema); font-size:15px; font-weight:700; transition:background-color 160ms ease; }
.libro:hover .libro-leer { background:#34513F; }

/* --- Lector --- */
.lector-sitio { display:flex; flex-direction:column; height:calc(100dvh - 73px); min-height:480px; }
.lector-barra { display:grid; grid-template-columns:auto minmax(0, 1fr) auto; align-items:center; gap:12px; min-height:52px; padding:4px clamp(12px, 3vw, 32px); border-bottom:1px solid var(--borde); }
.lector-barra h1 { margin:0; overflow:hidden; font:700 clamp(17px, 2vw, 20px)/1.2 Fraunces, serif; text-align:center; text-overflow:ellipsis; white-space:nowrap; }
.lector-volver, .lector-abrir { display:inline-flex; align-items:center; gap:6px; min-height:44px; padding:0 6px; border-radius:8px; color:var(--verde); font-size:15px; font-weight:700; text-decoration:none; }
.lector-volver:hover, .lector-abrir:hover { color:var(--terracota); }
.lector-volver:focus-visible, .lector-abrir:focus-visible, .lector-fin a:focus-visible { outline:3px solid var(--ocre); outline-offset:2px; }
.lector-fin { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:6px 20px; margin:0; padding:10px 16px; background:var(--salvia); color:var(--verde); font-size:15px; }
.lector-fin span { font-weight:700; }
.lector-fin a { display:inline-flex; align-items:center; gap:5px; min-height:32px; color:var(--verde); font-weight:600; text-underline-offset:3px; }
.lector-marco { position:relative; flex:1; min-height:0; }
.lector-marco iframe { display:block; width:100%; height:100%; border:0; background:var(--crema); }
.lector-cargando { position:absolute; inset:0; display:grid; place-content:center; gap:8px; padding:24px; background:var(--crema); color:#4F4A42; text-align:center; font-size:16px; }
.lector-cargando p { margin:0; }
.lector-cargando p:first-child { font:600 20px Fraunces, serif; color:var(--tinta); }
.lector-cargando a { color:var(--verde); font-weight:700; }

@media (max-width:560px) {
  .estante { gap:28px; }
  .libro { display:grid; grid-template-columns:116px minmax(0, 1fr); column-gap:18px; align-items:start; }
  .libro > * { grid-column:2; }
  .libro-tapa { grid-column:1; grid-row:1 / span 6; padding:10% 9% 0; border-radius:8px; }
  .libro-arco { gap:3px; padding:34% 6% 10%; border-radius:999px 999px 8px 8px; }
  .libro-arco strong { display:none; }
  .libro-arco { min-height:52%; }
  .libro-renglones { gap:5px; }
  .libro-renglones li { height:4px; }
  .libro h2 { margin:0 0 6px; font-size:21px; }
  .libro-resumen { font-size:15px; }
  .libro-temas { font-size:14px; }
  .libro-leer { justify-self:start; min-height:44px; padding:0 18px; font-size:14px; }
}
@media (max-width:720px) {
  .lector-sitio { height:calc(100dvh - 65px); }
  .lector-abrir span { display:none; }
  .lector-volver { font-size:0; gap:0; padding:0 10px; }
  .lector-barra { gap:4px; }
}
@media (prefers-reduced-motion: reduce) {
  .libro-tapa { transition:none; }
  .libro:hover .libro-tapa, .libro:focus-visible .libro-tapa { transform:none; }
}
</style>
