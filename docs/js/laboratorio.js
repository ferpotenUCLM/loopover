import { $, $$, MOTIVOS, NOMBRES, num, tiempo } from './curso.js';
import { Tablero } from './tablero.js';
import { columnas } from './graficos.js';
import { HEURISTICAS, META, aBitboard, aTexto, desdeTexto, mezclar, ordenColumnas, ordenFilas, sumas, textoAccion, tieneSolucion } from './motor.js';
import { cancelar, resolver } from './cliente.js';

/* ---------- Tablero ---------- */
const cifra = (t, v) => `<div class="cifra"><small>${t}</small><b>${v}</b></div>`;
const tablero = new Tablero($('#tablero'), {
  tablero: mezclar(5).tablero,
  botones: ['atras'],
  alPintar(b) {
    const { t } = b;
    const { df, dc } = sumas(t);
    if (document.activeElement !== $('#texto')) $('#texto').value = aTexto(t);
    $('#texto-error').textContent = tieneSolucion(t) ? '' : 'Este tablero es impar: no tiene solución. Puedes buscar igualmente y ver qué pasa.';
    $('#bitboard').textContent = `0x${aBitboard(t).toString(16).toUpperCase().padStart(16, '0')}`;
    $('#medidas').innerHTML = cifra('Σdf (filas)', df) + cifra('Σdc (columnas)', dc)
      + cifra('Orden de filas', ordenFilas(t)) + cifra('Orden de columnas', ordenColumnas(t))
      + cifra('Manhattan', HEURISTICAS.MANHATTAN(t)) + cifra('Admisible', HEURISTICAS.MANHATTAN_ADMISIBLE(t)) + cifra('Permutaciones', HEURISTICAS.PERMUTACIONES(t));
  },
});
$('#texto').addEventListener('input', () => {
  const texto = $('#texto').value;
  try { tablero.poner(desdeTexto(texto)); } catch (e) { $('#texto-error').textContent = e.message; }
});
$('#mezclar').addEventListener('click', () => tablero.poner(mezclar(+$('#mezcla-n').value).tablero));
$('#resuelto').addEventListener('click', () => tablero.poner(META));

/* ---------- Busqueda ---------- */
const usaH = (e) => ['A_ESTRELLA', 'VORAZ', 'A_ESTRELLA_ACOTADA'].includes(e);
function campos() {
  const e = $('#estrategia').value;
  $('#c-h').hidden = !usaH(e);
  $('#c-w').hidden = e !== 'A_ESTRELLA';
  $('#c-p').hidden = e !== 'PROFUNDIDAD';
  $('#c-c').hidden = e !== 'A_ESTRELLA_ACOTADA';
  $('#c-m').hidden = e === 'A_ESTRELLA_ACOTADA';
}
$('#estrategia').addEventListener('change', campos);
campos();

const cuaderno = [];
let ultima = null;
$('#buscar').addEventListener('click', async () => {
  const e = $('#estrategia').value;
  const h = usaH(e) ? $('#heuristica').value : 'CERO';
  const o = { estrategia: e, maxVisitados: +$('#limite').value };
  if (e === 'A_ESTRELLA') o.peso = +$('#peso').value;
  if (e === 'PROFUNDIDAD') o.profundidadMaxima = Math.min(40, Math.max(1, +$('#profundidad').value || 6));
  if (e === 'A_ESTRELLA_ACOTADA') { o.capacidad = Math.min(20000, Math.max(2, +$('#capacidad').value || 1000)); o.maxReexpansiones = 200_000; }
  const t = Uint8Array.from(tablero.t);
  const estado = $('#estado');
  $('#buscar').disabled = true;
  $('#parar').hidden = false;
  $('#solucion').hidden = true;
  estado.className = 'estado-info';
  estado.textContent = 'Buscando…';
  try {
    const r = await resolver(t, h, o, (p) => {
      estado.textContent = p.nivel ? `Generando la tabla: distancia ${p.nivel}, ${num(p.hechos)} entradas` : `Buscando… ${num(p.expandidos)} expandidos`;
    });
    const nombreH = usaH(e) ? $('#heuristica').selectedOptions[0].textContent.replace(/ \(.*\)/, '') : '';
    const extra = o.peso > 1 ? `, peso ${String(o.peso).replace('.', ',')}` : o.capacidad ? `, ${num(o.capacidad)} nodos` : o.profundidadMaxima ? `, límite ${o.profundidadMaxima}` : '';
    cuaderno.push({ tablero: aTexto(t), estrategia: NOMBRES[e] + extra, heuristica: nombreH, ...r });
    ultima = { t, r };
    estado.className = r.solucion ? 'estado-ok' : 'estado-mal';
    estado.innerHTML = r.solucion
      ? `<strong>${r.longitud === 0 ? 'Ya estaba resuelto.' : `Solución de ${r.longitud} ${r.longitud === 1 ? 'movimiento' : 'movimientos'}.`}</strong> ${num(r.expandidos)} expandidos, ${num(r.visitados)} visitados, ${tiempo(r.ms)}.`
      : `<strong>Sin solución:</strong> ${MOTIVOS[r.motivo]}. ${num(r.expandidos)} expandidos en ${tiempo(r.ms)}.`;
    if (r.longitud) {
      $('#pasos').innerHTML = r.solucion.map((a) => `<code>${textoAccion(a)}</code>`).join(' ');
      $('#solucion').hidden = false;
    }
    anotar();
  } catch (x) {
    estado.textContent = x.message === 'cancelado' ? 'Búsqueda parada.' : x.message;
  } finally { $('#buscar').disabled = false; $('#parar').hidden = true; }
});
$('#parar').addEventListener('click', cancelar);
$('#reproducir').addEventListener('click', async () => {
  const b = $('#reproducir');
  b.disabled = true;
  await tablero.poner(ultima.t);
  await tablero.reproducir(ultima.r.solucion);
  b.disabled = false;
});

/* ---------- Cuaderno ---------- */
function anotar() {
  $('#csv').disabled = $('#vaciar').disabled = cuaderno.length === 0;
  $('#cuaderno').innerHTML = cuaderno.length ? cuaderno.map((x) => `<tr><td><code>${x.tablero.slice(0, 8)}…</code></td><td>${x.estrategia}</td><td>${x.heuristica || '–'}</td><td class="n">${x.longitud ?? '–'}</td><td class="n">${num(x.expandidos)}</td><td class="n">${num(x.visitados)}</td><td class="n">${tiempo(x.ms)}</td></tr>`).join('') : '<tr><td colspan="7">Aún no has hecho ninguna búsqueda.</td></tr>';
  const iguales = cuaderno.filter((x) => x.tablero === cuaderno.at(-1)?.tablero).slice(-8);
  const caja = $('#comparar');
  if (iguales.length < 2) { caja.innerHTML = ''; caja.className = ''; return; }
  columnas(caja, {
    titulo: 'Expandidos en las búsquedas de este mismo tablero', ejeX: '', ejeY: 'Expandidos', unidad: 'expandidos', log: true, alto: 260,
    datos: iguales.map((x, i) => ({ x: `${i + 1}. ${x.estrategia.split(',')[0]}\n${x.longitud ? `${x.longitud} mov.` : 'sin sol.'}`, y: x.expandidos, nota: x.heuristica })),
  });
}
$('#vaciar').addEventListener('click', () => { cuaderno.length = 0; anotar(); });
$('#csv').addEventListener('click', () => {
  const campos = ['tablero', 'estrategia', 'heuristica', 'longitud', 'motivo', 'expandidos', 'visitados', 'reexpansiones', 'ms'];
  const filas = cuaderno.map((x) => campos.map((c) => `"${String(c === 'ms' ? x[c].toFixed(1) : x[c] ?? '').replace(/"/g, '""')}"`).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${campos.join(',')}\n${filas.join('\n')}\n`], { type: 'text/csv' }));
  a.download = 'cuaderno-loopover.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$$('select, input').forEach((x) => { x.autocomplete = 'off'; });
