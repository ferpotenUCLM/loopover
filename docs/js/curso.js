/*
 * Lo comun a todas las paginas: cabecera, indice, progreso (se guarda solo en
 * este navegador), preguntas con respuesta y color del codigo Java.
 */
export const REPO = 'https://github.com/ferpotenUCLM/loopover';

export const NIVELES = [
  { nombre: 'Juega', lema: 'Sin matemáticas: toca y descubre las reglas.' },
  { nombre: 'Busca a ciegas', lema: 'Convierte el juego en un problema de IA.' },
  { nombre: 'Busca con pistas', lema: 'Heurísticas, A* y experimentos.' },
  { nombre: 'Por dentro', lema: 'Bits, tablas, memoria y Java.' },
];

export const LECCIONES = [
  ['00-primer-movimiento.html', 'Tu primer movimiento'],
  ['01-dos-engranajes.html', 'Dos engranajes a la vez'],
  ['02-sin-marcha-atras.html', 'No hay marcha atrás'],
  ['03-retos.html', 'Retos: juega de verdad'],
  ['04-estados.html', 'Estados, acciones y meta'],
  ['05-frontera.html', 'Frontera y visitados'],
  ['06-explosion.html', 'La explosión combinatoria'],
  ['07-imposibles.html', 'Tableros imposibles'],
  ['08-heuristicas.html', 'Medir lo que falta'],
  ['09-admisible.html', '¿Puedo fiarme de la pista?'],
  ['10-a-estrella.html', 'A* paso a paso'],
  ['11-carrera.html', 'Carrera de algoritmos'],
  ['12-bitboard.html', 'Un tablero en 64 bits'],
  ['13-pattern-databases.html', 'Resolver medio puzzle antes'],
  ['14-poca-memoria.html', 'Buscar con poca memoria'],
  ['15-programa.html', 'El programa Java completo'],
].map(([url, titulo], n) => ({ n, url, titulo, nivel: n >> 2 }));

/* ---------- Progreso ---------- */
const CLAVE = 'loopover-curso';
export function leer() {
  try { return { hechas: [], retos: {}, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch { return { hechas: [], retos: {} }; }
}
export function guardar(cambios) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), ...cambios })); } catch { /* sin almacenamiento: no se guarda */ }
}
export function completar(n) {
  const { hechas } = leer();
  if (!hechas.includes(n)) guardar({ hechas: [...hechas, n] });
}

/* ---------- Tema claro u oscuro ---------- */
const tema = leer().tema;
if (tema) document.documentElement.dataset.tema = tema;
function cambiarTema() {
  const raiz = document.documentElement;
  const oscuro = raiz.dataset.tema ? raiz.dataset.tema === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches;
  raiz.dataset.tema = oscuro ? 'claro' : 'oscuro';
  guardar({ tema: raiz.dataset.tema });
}

/* ---------- Cabecera, migas y pie ---------- */
const dos = (n) => String(n).padStart(2, '0');
const ficha = (l, mini = '') => `<span class="fichita ${mini} f${l.nivel}">${dos(l.n)}</span>`;
const aqui = location.pathname.split('/').pop() || 'index.html';

function montarMarco() {
  const enlace = (url, texto) => `<a href="${url}" ${aqui === url ? 'aria-current="page"' : ''}>${texto}</a>`;
  document.body.insertAdjacentHTML('afterbegin', `<header class="cabecera">
    <a class="marca" href="index.html" aria-label="Loopover, inicio"><img src="icono.svg" alt=""><span>Loopover</span></a>
    <nav aria-label="Principal">${enlace('index.html', 'Lecciones')}${enlace('laboratorio.html', 'Laboratorio')}${enlace('referencia.html', 'Referencia')}</nav>
    <button type="button" id="tema" aria-label="Cambiar entre claro y oscuro" title="Claro u oscuro">◐</button></header>`);
  document.getElementById('tema').addEventListener('click', cambiarTema);

  const l = LECCIONES.find((x) => x.url === aqui);
  if (l) {
    const main = document.querySelector('main');
    main.insertAdjacentHTML('afterbegin', `<div class="migas">${ficha(l)}<span>Nivel ${l.nivel + 1}: ${NIVELES[l.nivel].nombre}</span></div>`);
    const antes = LECCIONES[l.n - 1];
    const despues = LECCIONES[l.n + 1] || { url: 'laboratorio.html', titulo: 'Laboratorio libre', nivel: 3 };
    main.insertAdjacentHTML('beforeend', `<nav class="siguiente" aria-label="Lecciones">
      ${antes ? `<a href="${antes.url}">${ficha(antes)}<span><small>Anterior</small>${antes.titulo}</span></a>` : ''}
      <a href="${despues.url}">${despues.n ? ficha(despues) : ''}<span><small>Siguiente</small>${despues.titulo}</span></a></nav>`);
  }
  document.body.insertAdjacentHTML('beforeend', `<footer class="pie"><div>
    <span>Fernando Potenciano Santiago</span><a href="${REPO}">Código en GitHub</a>
    <a href="referencia.html">Glosario y referencia</a><a href="pruebas.html">Comprobar los cálculos</a></div></footer>`);
}

/* ---------- Preguntas: <fieldset class="pregunta" data-ok="1"> ---------- */
function montarPreguntas() {
  const todas = [...document.querySelectorAll('.pregunta')];
  const bien = new Set();
  todas.forEach((p, k) => {
    p.insertAdjacentHTML('beforeend', '<p class="porque" aria-live="polite"></p>');
    p.querySelectorAll('label').forEach((l, i) => {
      const r = l.querySelector('input');
      r.type = 'radio';
      r.name = `pregunta-${k}`;
      r.addEventListener('change', () => {
        const ok = i === +p.dataset.ok;
        p.querySelectorAll('label').forEach((x) => x.classList.remove('ok', 'no'));
        l.classList.add(ok ? 'ok' : 'no');
        p.querySelector('.porque').innerHTML = `<strong>${ok ? 'Correcto.' : 'No.'}</strong> ${l.dataset.porque || ''}`;
        if (ok) bien.add(k);
        const l0 = LECCIONES.find((x) => x.url === aqui);
        if (l0 && bien.size === todas.length) {
          completar(l0.n);
          document.getElementById('superada').innerHTML = '<strong>Lección completada.</strong> Queda marcada en tu mapa.';
        }
      });
    });
  });
  todas.at(-1)?.insertAdjacentHTML('afterend', '<p id="superada" class="estado-ok" aria-live="polite"></p>');
}

/* ---------- Color del codigo Java ---------- */
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TROZOS = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d[\w.]*)\b|\b(abstract|boolean|break|byte|case|catch|char|class|continue|default|double|else|enum|final|float|for|if|implements|import|int|long|new|null|private|public|return|static|switch|this|throw|true|false|try|void|while)\b|\b([a-zA-Z_]\w*)(?=\()/g;
export const colorear = (codigo) => {
  let html = '';
  let fin = 0;
  for (const m of codigo.matchAll(TROZOS)) {
    html += escapar(codigo.slice(fin, m.index));
    const clase = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'u' : m[4] ? 'k' : 'a';
    html += `<span class="${clase}">${escapar(m[0])}</span>`;
    fin = m.index + m[0].length;
  }
  return html + escapar(codigo.slice(fin));
};

function montarCodigo() {
  document.querySelectorAll('figure.java').forEach((f) => {
    const code = f.querySelector('code');
    if (!f.classList.contains('terminal')) code.innerHTML = colorear(code.textContent);
    f.querySelector('pre').tabIndex = 0;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Copiar';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code.textContent); b.textContent = 'Copiado'; } catch { b.textContent = 'No se pudo copiar'; }
      setTimeout(() => { b.textContent = 'Copiar'; }, 1600);
    });
    f.querySelector('figcaption').append(b);
  });
}

montarMarco();
montarPreguntas();
montarCodigo();

/* ---------- Utilidades ---------- */
export const $ = (s, raiz = document) => raiz.querySelector(s);
export const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];
/** 1234567 -> 1 234 567, con espacio fino que no se parte. */
export const num = (n) => Number(n).toLocaleString('es-ES').replace(/\./g, '\u202f');
export const tiempo = (ms) => (ms < 1 ? 'menos de 1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s`);
export const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
export const NOMBRES = {
  ANCHURA: 'Anchura', PROFUNDIDAD: 'Profundidad', COSTO_UNIFORME: 'Coste uniforme', VORAZ: 'Voraz', A_ESTRELLA: 'A*', A_ESTRELLA_ACOTADA: 'SMA*',
};
/** Por que se paro una busqueda sin solucion. */
export const MOTIVOS = {
  limite: 'llegó al límite de estados', profundidad: 'llegó al límite de profundidad', agotada: 'no quedan estados por mirar',
  reexpansiones: 'demasiadas reexpansiones', memoria: 'el camino no cabe en la memoria',
};
