import { $, num } from '../curso.js';
import { Tablero } from '../tablero.js';
import { mostrarPista, quitarPista } from '../graficos.js';
import { generarTabla } from '../cliente.js';
import { ACCIONES, HEURISTICAS, PBD, aplicar, buscar, esMeta, mezclar, textoAccion } from '../motor.js';

const MAXIMO = 60;
// Dos tablas de 6 fichas, calculadas aparte la primera vez que se piden.
let tablas = null;
async function heuristica(nombre) {
  if (nombre !== 'TABLAS') return HEURISTICAS[nombre];
  if (!tablas) {
    $('#resumen').textContent = 'Generando las dos tablas…';
    tablas = await Promise.all([[0, 1, 2, 3, 4, 5], [10, 11, 12, 13, 14, 15]].map(async (piezas) => {
      const p = new PBD(piezas);
      p.datos = (await generarTabla(piezas)).datos;
      return p;
    }));
  }
  return (t) => Math.max(tablas[0].valor(t), tablas[1].valor(t));
}

/** A* guardando cada expansion. Para como mucho en MAXIMO expansiones. */
function trazar(inicial, estrategia, h, w) {
  const f = (g, x) => (estrategia === 'VORAZ' ? x : estrategia === 'COSTO_UNIFORME' ? g : Math.round(g + w * x));
  const alGenerar = estrategia === 'VORAZ';
  const clave = (t) => String.fromCharCode(...t);
  const mejor = new Map([[clave(inicial), 0]]);
  const h0 = h(inicial);
  const cubos = new Map(); // f -> cola de nodos
  let orden = 0;
  const meter = (n) => { n.orden = orden++; if (!cubos.has(n.f)) cubos.set(n.f, []); cubos.get(n.f).push(n); };
  const sacar = () => { const k = Math.min(...cubos.keys()); const n = cubos.get(k).shift(); if (!cubos.get(k).length) cubos.delete(k); return n; };
  meter({ t: inicial, g: 0, h: h0, f: f(0, h0), padre: null, a: null });
  const pasos = [];
  const foto = (n, fin) => pasos.push({ n, fin, frontera: [...cubos].map(([k, c]) => [k, c.length]).sort((a, b) => a[0] - b[0]) });
  while (cubos.size) {
    const n = sacar();
    if (n.g > mejor.get(clave(n.t))) continue;
    if (!alGenerar && esMeta(n.t)) { foto(n, true); return pasos; }
    if (pasos.length >= MAXIMO) return pasos;
    let final = null;
    for (const a of ACCIONES) {
      const t = aplicar(n.t, a);
      const g = n.g + 1;
      if (alGenerar && esMeta(t)) { final = { t, g, h: 0, f: 0, padre: n, a }; break; }
      const k = clave(t);
      if ((mejor.get(k) ?? Infinity) <= g) continue;
      mejor.set(k, g);
      const x = h(t);
      meter({ t, g, h: x, f: f(g, x), padre: n, a });
    }
    foto(n, false);
    if (final) { foto(final, true); return pasos; }
  }
  return pasos;
}

let inicial;
let pasos = [];
let k = 0;
let reloj = null;
const nodo = new Tablero($('#nodo'), { quieto: true, peque: true, lectura: false });

function nuevo() {
  const d = +$('#distancia').value;
  do { inicial = mezclar(d).tablero; } while (buscar(inicial, { h: HEURISTICAS.MANHATTAN_ADMISIBLE }).longitud !== d);
  calcular();
}
async function calcular() {
  parar();
  const e = $('#estrategia').value;
  $('#heuristica').disabled = e === 'COSTO_UNIFORME';
  $('#peso').disabled = e !== 'A_ESTRELLA';
  $('#peso-valor').textContent = Number($('#peso').value).toLocaleString('es-ES');
  const nombre = $('#heuristica').value;
  const h = await heuristica(nombre);
  if (nombre !== $('#heuristica').value) return; // ha cambiado mientras se generaban
  pasos = trazar(inicial, $('#estrategia').value, h, +$('#peso').value);
  k = 0;
  pintar();
}

const NS = 'http://www.w3.org/2000/svg';
function pintarArbol() {
  const vistos = pasos.slice(0, k + 1).map((p) => p.n);
  const filas = [];
  vistos.forEach((n) => { (filas[n.g] ||= []).push(n); });
  const paso = 52;
  const ancho = Math.max($('#arbol').clientWidth - 2, Math.max(...filas.map((f) => f?.length || 0)) * paso + 90);
  const alto = filas.length * 82 + 14;
  const pos = new Map();
  filas.forEach((f, g) => f?.forEach((n, i) => pos.set(n, [70 + (ancho - 90) * ((i + 0.5) / f.length), 40 + g * 82])));
  const camino = new Set();
  const ultimo = pasos[k];
  if (ultimo.fin) for (let n = ultimo.n; n; n = n.padre) camino.add(n);
  const lineas = [];
  const puntos = [];
  filas.forEach((f, g) => { if (f) puntos.push(`<text x="8" y="${45 + g * 82}" font-size="13" fill="var(--tinta-2)">g = ${g}</text>`); });
  vistos.forEach((n, i) => {
    const [x, y] = pos.get(n);
    if (n.padre) {
      const [px, py] = pos.get(n.padre);
      const c = camino.has(n);
      lineas.push(`<path d="M${px},${py}C${px},${py + 40} ${x},${y - 40} ${x},${y}" fill="none" stroke="${c ? 'var(--accion)' : 'var(--linea-fuerte)'}" stroke-width="${c ? 3 : 1.2}"/>`);
    }
    const actual = i === k;
    const meta = ultimo.fin && n === ultimo.n;
    puntos.push(`<g data-i="${i}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="19" fill="${meta ? 'var(--bien)' : actual ? 'var(--accion)' : camino.has(n) ? 'var(--fila-suave)' : 'var(--hoja)'}" stroke="${camino.has(n) || actual ? 'var(--accion)' : 'var(--linea-fuerte)'}" stroke-width="2"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${meta || actual ? 'var(--accion-tinta)' : 'var(--tinta)'}">${n.f}</text></g>`);
  });
  $('#arbol').innerHTML = `<svg xmlns="${NS}" width="${ancho}" height="${alto}" style="display:block">${lineas.join('')}${puntos.join('')}</svg>`;
  const [x, y] = pos.get(ultimo.n);
  $('#arbol').scrollTo({ left: x - $('#arbol').clientWidth / 2, top: y - 200 });
}

function pintar() {
  const p = pasos[k];
  const { n } = p;
  pintarArbol();
  nodo.poner(n.t);
  const camino = [];
  for (let x = n; x.padre; x = x.padre) camino.unshift(textoAccion(x.a));
  $('#nodo-titulo').innerHTML = p.fin ? 'La meta' : `Expansión ${k + 1}${camino.length ? `, tras ${camino.map((a) => `<code>${a}</code>`).join(' ')}` : ': el tablero inicial'}`;
  $('#g').textContent = n.g;
  $('#h').textContent = n.h;
  $('#f').textContent = n.f;
  const max = Math.max(...p.frontera.map((x) => x[1]), 1);
  $('#frontera').innerHTML = p.frontera.length ? p.frontera.slice(0, 8).map(([f, c]) => `<div style="display:grid;grid-template-columns:4rem 1fr 4rem;gap:.6rem;align-items:center;font-size:.95rem">
    <span>f = ${f}</span><span style="height:12px;border-radius:0 4px 4px 0;background:var(--s1);width:${Math.max(1, (c / max) * 100)}%"></span><span style="font-variant-numeric:tabular-nums">${num(c)}</span></div>`).join('') : '<p>Nada.</p>';
  const u = pasos.at(-1);
  const expandidos = pasos.length - (u.fin ? 1 : 0);
  $('#resumen').innerHTML = u.fin
    ? `Encuentra una solución de <strong>${u.n.g} movimientos</strong> expandiendo <strong>${expandidos}</strong> ${expandidos === 1 ? 'tablero' : 'tableros'}. Lo más corto posible es ${$('#distancia').value}.`
    : `Tras <strong>${MAXIMO} expansiones</strong> todavía no ha llegado. Aquí se corta para que el árbol quepa.`;
  $('#atras').disabled = k === 0;
  $('#adelante').disabled = $('#final').disabled = k === pasos.length - 1;
  if (k === pasos.length - 1) parar();
}
function parar() { clearInterval(reloj); reloj = null; $('#auto').textContent = 'Reproducir'; }

['#estrategia', '#heuristica'].forEach((s) => $(s).addEventListener('change', calcular));
$('#peso').addEventListener('input', calcular);
$('#distancia').addEventListener('change', nuevo);
$('#otro').addEventListener('click', nuevo);
$('#adelante').addEventListener('click', () => { if (k < pasos.length - 1) { k++; pintar(); } });
$('#atras').addEventListener('click', () => { parar(); if (k) { k--; pintar(); } });
$('#final').addEventListener('click', () => { k = pasos.length - 1; pintar(); });
$('#auto').addEventListener('click', () => {
  if (reloj) { parar(); return; }
  if (k === pasos.length - 1) { k = 0; pintar(); }
  $('#auto').textContent = 'Parar';
  reloj = setInterval(() => { k++; pintar(); }, 900);
});
$('#arbol').addEventListener('pointermove', (e) => {
  const i = e.target.closest('[data-i]')?.dataset.i;
  if (i === undefined) { quitarPista(); return; }
  const { n } = pasos[i];
  mostrarPista(`<strong>f = ${n.f}</strong><br>g = ${n.g}, h = ${n.h}${n.a !== null ? `<br>acción ${textoAccion(n.a)}` : ''}`, e.clientX, e.clientY);
});
$('#arbol').addEventListener('pointerleave', quitarPista);
nuevo();
