import { $, $$, num, tiempo } from '../curso.js';
import { Tablero } from '../tablero.js';
import { desdeTexto } from '../motor.js';
import { censo, resolver } from '../cliente.js';

const OPCIONES = { MANHATTAN: 'Manhattan', MANHATTAN_ADMISIBLE: 'Manhattan admisible', PERMUTACIONES: 'Permutaciones', CERO: 'Decir siempre 0', 'PBD:0,1,2,3,4': 'Tabla de 5 fichas' };
$('#heuristicas').innerHTML = Object.entries(OPCIONES).map(([k, v]) => `<button class="boton" data-h="${k}">${v}</button>`).join('');

const culpable = new Tablero($('#culpable'), { quieto: true, peque: true, lectura: false });
let ejemplo = null;

$('#heuristicas').addEventListener('click', async (e) => {
  const h = e.target.closest('[data-h]')?.dataset.h;
  if (!h) return;
  $$('#heuristicas button').forEach((b) => { b.disabled = true; b.classList.toggle('fuerte', b.dataset.h === h); });
  const v = $('#veredicto');
  v.className = 'estado-info';
  v.textContent = 'Calculando la distancia real de un millón de tableros…';
  try {
    const r = await censo(h);
    const total = r.matriz.reduce((s, f) => s + f.reduce((a, b) => a + b, 0), 0);
    const exagera = r.matriz.reduce((s, f, d) => s + f.reduce((a, b, k) => a + (k > d ? b : 0), 0), 0);
    v.className = exagera ? 'estado-mal' : 'estado-ok';
    v.innerHTML = exagera
      ? `<strong>✗ Exagera en ${num(exagera)} tableros</strong> de ${num(total)}. No es admisible.`
      : `<strong>✓ No exagera en ninguno</strong> de los ${num(total)} tableros. Eso no lo demuestra para el resto: hace falta un razonamiento.`;
    v.innerHTML += ` <small>(${tiempo(r.ms)})</small>`;
    pintarMatriz(r.matriz);
    ejemplo = r.ejemplo;
    $('#ejemplo').hidden = !ejemplo;
    if (ejemplo) {
      culpable.poner(desdeTexto(ejemplo.tablero));
      $('#culpable-texto').innerHTML = `Está a <strong>${ejemplo.d}</strong> ${ejemplo.d === 1 ? 'movimiento' : 'movimientos'} y la heurística dice <strong>${ejemplo.h}</strong>.<br><code>${ejemplo.tablero}</code>`;
    }
  } catch (err) { v.textContent = err.message; } finally { $$('#heuristicas button').forEach((b) => { b.disabled = false; }); }
});

function pintarMatriz(matriz) {
  // Con Manhattan salen muchos valores: se agrupan los grandes.
  const max = Math.max(...matriz.map((f) => f.findLastIndex((x) => x > 0)));
  const tope = Math.min(max, 6);
  const celdas = (f) => Array.from({ length: tope + 1 }, (_, k) => (k === tope && max > tope ? f.slice(k).reduce((a, b) => a + (b || 0), 0) : f[k] || 0));
  $('#matriz').innerHTML = `<table><caption style="text-align:left;padding-bottom:.4rem">Cuántos tableros hay de cada tipo. En rojo, los casos en que la pista exagera.</caption>
    <thead><tr><th>Distancia real</th>${Array.from({ length: tope + 1 }, (_, k) => `<th class="n">dice ${k}${k === tope && max > tope ? ' o más' : ''}</th>`).join('')}</tr></thead>
    <tbody>${matriz.map((f, d) => `<tr><td>${d}</td>${celdas(f).map((x, k) => {
      const fondo = !x ? '' : k > d ? 'background:var(--mal-suave);font-weight:700' : k === d ? 'background:var(--bien-suave);font-weight:700' : 'background:var(--hundido)';
      return `<td class="n" style="${fondo}">${x ? (k > d ? '✗ ' : '') + num(x) : ''}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
}

$('#resolverlo').addEventListener('click', async () => {
  const boton = $('#resolverlo');
  boton.disabled = true;
  const t = desdeTexto(ejemplo.tablero);
  const r = await resolver(t, 'MANHATTAN_ADMISIBLE');
  await culpable.poner(t);
  await culpable.reproducir(r.solucion, { velocidad: 500 });
  boton.disabled = false;
});
