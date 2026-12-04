// Lector compartido de los libritos "Finanzas al toque".
(() => {
  const raiz = document.querySelector('.lector');
  const id = raiz.dataset.librito;
  const placas = [...document.querySelectorAll('.placa')];
  const N = placas.length;
  const escenario = document.getElementById('escenario');
  const anterior = document.getElementById('anterior');
  const siguiente = document.getElementById('siguiente');
  const cuenta = document.getElementById('cuenta');
  const botonSonido = document.getElementById('sonido');
  const retomar = document.querySelector('.retomar');
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
  const embebido = window.parent !== window;
  const CLAVE = `finanzas:${id}`;
  const DURACION = 650;

  const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

  let actual = 0;
  let conSonido = leer('finanzas:sonido') === '1';

  // --- La hoja que se dobla ------------------------------------------------
  // La placa que se va se recorta por una línea de pliegue que arranca en diagonal desde
  // la punta de abajo a la derecha y se endereza a medida que avanza. Lo recortado se
  // refleja sobre esa línea y se pinta como el dorso del papel.
  const hoja = document.createElement('div');
  hoja.className = 'hoja';
  hoja.setAttribute('aria-hidden', 'true');
  hoja.hidden = true;
  hoja.innerHTML = '<div class="dorso"></div>';
  escenario.appendChild(hoja);
  const dorso = hoja.firstChild;
  const NADA = 'polygon(0 0, 0 0, 0 0)';

  function recortar(poligono, n, d, quedarAbajo) {
    const f = q => q[0] * n[0] + q[1] * n[1] - d;
    const salida = [];
    for (let i = 0; i < poligono.length; i++) {
      const a = poligono[i], b = poligono[(i + 1) % poligono.length], fa = f(a), fb = f(b);
      const ia = quedarAbajo ? fa <= 0 : fa >= 0, ib = quedarAbajo ? fb <= 0 : fb >= 0;
      if (ia) salida.push(a);
      if (ia !== ib) { const t = fa / (fa - fb); salida.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return salida;
  }
  const aCss = pts => pts.length < 3 ? NADA : `polygon(${pts.map(q => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join(',')})`;

  let medida = { w: 0, h: 0 };
  function prepararHoja(placa) {
    // Sólo se dobla lo que se ve: en placas largas, el pliegue nace en la punta visible.
    medida = { w: placa.offsetWidth, h: Math.min(placa.offsetHeight, escenario.clientHeight - placa.offsetTop) };
    hoja.style.width = `${medida.w}px`;
    hoja.style.height = `${medida.h}px`;
    hoja.hidden = false;
  }

  function doblar(placa, u) {
    const { w, h } = medida;
    if (u <= 0.001) {
      placa.style.clipPath = '';
      placa.style.removeProperty('--sombra');
      dorso.style.clipPath = NADA;
      return;
    }
    const ang = (48 - 36 * Math.min(1, u * 1.25)) * Math.PI / 180, n = [Math.cos(ang), Math.sin(ang)];
    const dmax = n[0] * w + n[1] * h, d = dmax * (1 - u) - 8 * u;
    const rect = [[0, 0], [w, 0], [w, h], [0, h]];
    placa.style.clipPath = aCss(recortar(rect, n, d, true));
    dorso.style.clipPath = aCss(recortar(rect, n, d, false).map(q => {
      const s2 = 2 * (q[0] * n[0] + q[1] * n[1] - d);
      return [q[0] - s2 * n[0], q[1] - s2 * n[1]];
    }));
    const grados = 90 + ang * 180 / Math.PI, L = Math.abs(w * n[0]) + Math.abs(h * n[1]);
    const pos = d - ((w / 2 * n[0] + h / 2 * n[1]) - L / 2);
    const lejos = Math.max(0, pos - Math.min(dmax - d, pos));
    dorso.style.background = `linear-gradient(${grados.toFixed(1)}deg, #FBF7EF ${lejos.toFixed(1)}px, #E9E1D1 ${((lejos + pos) / 2).toFixed(1)}px, #CBBFA8 ${(pos - 6).toFixed(1)}px, #A89C86 ${pos.toFixed(1)}px)`;
    const k = Math.min(1, u * 3);
    placa.style.setProperty('--sombra', `linear-gradient(${grados.toFixed(1)}deg, transparent ${Math.max(0, pos - 110 * k).toFixed(1)}px, rgba(0,0,0,${(0.32 * k).toFixed(3)}) ${pos.toFixed(1)}px)`);
  }

  const suave = x => 0.5 - 0.5 * Math.cos(Math.PI * x);
  let enCurso = null;

  // Anima el doblez de `placa` de `desde` a `hasta`; un toque nuevo lo termina en el acto.
  function animarDoblez(placa, desde, hasta, alTerminar) {
    const ms = Math.max(160, DURACION * Math.abs(hasta - desde));
    const t0 = performance.now();
    let cuadro = 0;
    const cerrar = () => { cancelAnimationFrame(cuadro); doblar(placa, hasta); enCurso = null; alTerminar(); };
    const paso = ahora => {
      const x = Math.min(1, (ahora - t0) / ms);
      doblar(placa, desde + (hasta - desde) * suave(x));
      if (x < 1) cuadro = requestAnimationFrame(paso); else cerrar();
    };
    enCurso = { terminar: cerrar };
    cuadro = requestAnimationFrame(paso);
  }

  function limpiar() {
    placas.forEach(p => { p.style.zIndex = ''; p.style.clipPath = ''; p.style.removeProperty('--sombra'); });
    dorso.style.clipPath = NADA;
    hoja.hidden = true;
  }

  // Deja lista la escena: la placa de arriba es la que se dobla, la de abajo la que aparece.
  function escena(de, a) {
    const adelante = a > de;
    const arriba = adelante ? placas[de] : placas[a];
    const abajo = adelante ? placas[a] : placas[de];
    placas[a].hidden = false;
    arriba.style.zIndex = 3;
    abajo.style.zIndex = 1;
    escenario.scrollTop = 0;
    prepararHoja(arriba);
    return { arriba, adelante };
  }

  function ir(n, { animar = true, desde = null } = {}) {
    n = Math.max(0, Math.min(N - 1, n));
    if (Number.isNaN(n) || n === actual) return;
    if (enCurso) enCurso.terminar();
    const vieja = actual;
    actual = n;
    retomar.hidden = true;
    actualizar();
    if (!animar || sinMovimiento.matches) {
      placas[vieja].hidden = true;
      placas[n].hidden = false;
      limpiar();
      escenario.scrollTop = 0;
      return;
    }
    sonar();
    const { arriba, adelante } = desde ? desde : escena(vieja, n);
    const inicio = desde ? desde.u : (adelante ? 0 : 1);
    animarDoblez(arriba, inicio, adelante ? 1 : 0, () => {
      placas[vieja].hidden = true;
      limpiar();
    });
  }

  function actualizar() {
    cuenta.textContent = placas[actual].dataset.nombre;
    anterior.disabled = actual === 0;
    siguiente.disabled = actual === N - 1;
    history.replaceState(null, '', actual ? `#${actual}` : location.pathname + location.search);
    guardar(CLAVE, String(actual));
    if (embebido) {
      window.parent.postMessage({ fuente: 'finanzas', librito: id, placa: actual, total: N, fin: actual === N - 1 }, location.origin);
    }
  }

  // Ruido de papel, apagado de entrada (en el aula o en el colectivo molesta).
  let audio = null;
  function sonar() {
    if (!conSonido) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const sr = audio.sampleRate, ahora = audio.currentTime, d = 0.45;
      const n = Math.floor(sr * d), buf = audio.createBuffer(1, n, sr), x = buf.getChannelData(0);
      let m = 0.6, objetivo = 0.6;
      const paso = Math.floor(sr / 45);
      for (let i = 0; i < n; i++) {
        if (i % paso === 0) objetivo = 0.35 + Math.random() * 0.65;
        m += (objetivo - m) * 0.004;
        x[i] = (Math.random() * 2 - 1) * m;
      }
      const src = audio.createBufferSource(); src.buffer = buf;
      const hp = audio.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const bp = audio.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(1700, ahora); bp.frequency.linearRampToValueAtTime(2700, ahora + 0.18);
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, ahora); g.gain.exponentialRampToValueAtTime(0.14, ahora + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, ahora + d);
      src.connect(hp).connect(bp).connect(g).connect(audio.destination); src.start(ahora);
    } catch { /* sin audio */ }
  }

  function pintarSonido() {
    botonSonido.setAttribute('aria-pressed', String(conSonido));
  }
  botonSonido.addEventListener('click', () => {
    conSonido = !conSonido;
    guardar('finanzas:sonido', conSonido ? '1' : '0');
    pintarSonido();
  });

  anterior.addEventListener('click', () => ir(actual - 1));
  siguiente.addEventListener('click', () => ir(actual + 1));
  document.querySelectorAll('.ir-placa').forEach(b => b.addEventListener('click', () => ir(Number(b.dataset.placa))));

  // Arrastrar a los costados dobla la hoja con el dedo; arriba y abajo hace scroll.
  let toque = null;
  escenario.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || enCurso) return;
    toque = { x: e.clientX, y: e.clientY, t: performance.now(), escena: null, u: 0 };
  });
  escenario.addEventListener('pointermove', e => {
    if (!toque) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.escena) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < 1.3 * Math.abs(dy)) return;
      const destino = actual + (dx < 0 ? 1 : -1);
      if (destino < 0 || destino >= N || sinMovimiento.matches) return;
      toque.destino = destino;
      toque.escena = escena(actual, destino);
    }
    const avance = Math.max(0, Math.min(1, Math.abs(dx) / (medida.w * 0.85)));
    toque.u = toque.escena.adelante ? avance : 1 - avance;
    doblar(toque.escena.arriba, toque.u);
  });
  function soltar(e, cancelado) {
    if (!toque) return;
    const t = toque;
    toque = null;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (!t.escena) {
      if (!cancelado && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) ir(actual + (dx < 0 ? 1 : -1));
      return;
    }
    const avance = t.escena.adelante ? t.u : 1 - t.u;
    const rapido = Math.abs(dx) / (performance.now() - t.t) > 0.5;
    if (!cancelado && (avance > 0.3 || rapido)) {
      ir(t.destino, { desde: { ...t.escena, u: t.u } });
    } else {
      // No llegó: la hoja vuelve a su lugar.
      const destino = t.destino;
      animarDoblez(t.escena.arriba, t.u, t.escena.adelante ? 0 : 1, () => { placas[destino].hidden = true; limpiar(); });
    }
  }
  escenario.addEventListener('pointerup', e => soltar(e, false));
  escenario.addEventListener('pointercancel', e => soltar(e, true));

  function tecla(clave) {
    if (clave === 'ArrowRight') ir(actual + 1);
    else if (clave === 'ArrowLeft') ir(actual - 1);
    else if (clave === 'Home') ir(0);
    else if (clave === 'End') ir(N - 1);
    else return false;
    return true;
  }
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (tecla(e.key)) e.preventDefault();
  });
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.data?.fuente !== 'finanzas-sitio') return;
    if (e.data.tecla) tecla(e.data.tecla);
    if (Number.isInteger(e.data.placa)) ir(e.data.placa);
  });
  window.addEventListener('hashchange', () => ir(parseInt(location.hash.slice(1), 10) || 0));

  // Arranque: la placa del enlace, o la tapa con la opción de seguir donde quedaste.
  pintarSonido();
  const pedida = parseInt(location.hash.slice(1), 10);
  if (pedida > 0 && pedida < N) {
    ir(pedida, { animar: false });
  } else {
    const guardada = parseInt(leer(CLAVE), 10);
    actualizar();
    if (guardada > 0 && guardada < N) {
      retomar.querySelector('span').textContent = `Te quedaste en la ${placas[guardada].dataset.nombre.toLowerCase()}.`;
      retomar.querySelector('button').addEventListener('click', () => ir(guardada));
      retomar.hidden = false;
      guardar(CLAVE, String(guardada));
    }
  }
})();
