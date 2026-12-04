/* Lector de voz de profeluna.ar.
 * Sienna (sienna.js) trae un botón "Lector de pantalla" que sólo anuncia que se activó:
 * no lee el contenido. Este script hace la lectura: con esa opción activada, lee en voz
 * alta (en español) el texto que se toca o se hace clic, y lo que recibe el foco con Tab.
 * Esc corta la lectura. Funciona también dentro de los libritos (mismo sitio, misma preferencia). */
(() => {
  if (!('speechSynthesis' in window) || window.__lectorVoz) return;
  window.__lectorVoz = true;

  const CLAVE = 'asw-user-settings';
  const IGNORAR = '.asw-menu, .asw-menu-btn, .asw-widget';
  const LEGIBLE = 'h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,figcaption,blockquote,label,summary,a,button,img,[aria-label],[role="button"]';
  const ROLES = { A: 'Enlace', BUTTON: 'Botón', H1: 'Título', H2: 'Título', H3: 'Subtítulo', IMG: 'Imagen' };

  const activo = () => {
    try { return Boolean(JSON.parse(localStorage.getItem(CLAVE) || '{}')?.states?.['screen-reader']); } catch { return false; }
  };

  // Voz en español, preferentemente rioplatense o latinoamericana.
  let voz = null;
  function elegirVoz() {
    const voces = speechSynthesis.getVoices();
    const normal = v => v.lang.replace('_', '-').toLowerCase();
    voz = ['es-ar', 'es-419', 'es-us', 'es-mx', 'es-es'].map(p => voces.find(v => normal(v) === p)).find(Boolean)
      || voces.find(v => normal(v).startsWith('es')) || null;
  }
  elegirVoz();
  speechSynthesis.addEventListener?.('voiceschanged', elegirVoz);

  const estilo = document.createElement('style');
  estilo.textContent = '.lv-leyendo{outline:3px solid #DEA23B !important;outline-offset:3px !important;border-radius:4px}';
  document.head.appendChild(estilo);

  let marcado = null;
  function marcar(el) {
    marcado?.classList.remove('lv-leyendo');
    marcado = el;
    el?.classList.add('lv-leyendo');
  }

  function textoDe(el) {
    let texto = el.getAttribute('aria-label') || (el.tagName === 'IMG' ? el.alt : '') || el.innerText || el.textContent || '';
    texto = texto.replace(/\s+/g, ' ').trim();
    if (!texto) return '';
    if (texto.length > 900) texto = `${texto.slice(0, 900)}…`;
    const rol = ROLES[el.tagName] || (el.getAttribute('role') === 'button' ? 'Botón' : '');
    return rol && rol !== 'Título' && rol !== 'Subtítulo' ? `${rol}: ${texto}` : texto;
  }

  let ultimo = { el: null, t: 0 };
  function leer(el) {
    if (!el || el.closest(IGNORAR)) return;
    const ahora = performance.now();
    if (ultimo.el === el && ahora - ultimo.t < 600) return; // clic + foco del mismo elemento
    ultimo = { el, t: ahora };
    const texto = textoDe(el);
    if (!texto) return;
    speechSynthesis.cancel();
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = voz?.lang || document.documentElement.lang || 'es';
    if (voz) frase.voice = voz;
    frase.rate = 0.95;
    frase.onend = () => { if (marcado === el) marcar(null); };
    marcar(el);
    // Algunos navegadores descartan lo que se pide justo después de cancel().
    setTimeout(() => speechSynthesis.speak(frase), 60);
  }

  document.addEventListener('click', e => {
    if (!activo()) return;
    const el = e.target.closest?.(LEGIBLE) || e.target;
    leer(el);
  }, true);

  document.addEventListener('focusin', e => {
    if (activo() && e.target !== document.body) leer(e.target);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && speechSynthesis.speaking) { speechSynthesis.cancel(); marcar(null); }
  });

  // Si se apaga desde el menú (en esta pestaña u otra), callarse.
  window.addEventListener('storage', e => { if (e.key === CLAVE && !activo()) { speechSynthesis.cancel(); marcar(null); } });
})();
