import { $, $$, num, tiempo } from '../curso.js';
import { columnas } from '../graficos.js';
import { desdeTexto } from '../motor.js';
import { resolver } from '../cliente.js';

/** Tableros nuevos a cada distancia (recorrido completo hacia atras desde la meta). */
const NUEVOS = [1, 32, 1024, 31744, 970696, 29480290];
const TOTAL = 10461394944000;

function dibujar(log) {
  columnas($('#niveles'), {
    titulo: 'Tableros nuevos en cada paso',
    ejeX: 'Movimientos',
    ejeY: 'Tableros nuevos',
    unidad: 'tableros nuevos',
    log,
    datos: NUEVOS.map((y, x) => ({ x, y })),
  });
  $('#escala-texto').innerHTML = log
    ? 'Ahora cada línea vale cien veces más que la anterior. Las columnas suben en línea recta: esa es la firma de un <strong>crecimiento exponencial</strong>.'
    : 'Las primeras columnas existen, pero la última las aplasta. Cambia a la escala logarítmica para verlas.';
}
$$('[name="escala"]').forEach((r) => r.addEventListener('change', () => dibujar(r.value === 'log')));
dibujar(false);

/* ---------- Anchura de verdad ---------- */
const TABLEROS = { 1: '00010603040510070914110812130215', 2: '00010203040506070810111215091314', 3: '00010512041006070809031113140215', 4: '00091503040113021407110805061012' };
const hechos = new Map();
$('#lanzar').innerHTML = Object.keys(TABLEROS).map((d) => `<button class="boton" data-d="${d}">${d} ${d === '1' ? 'movimiento' : 'movimientos'}</button>`).join('');
$('#lanzar').addEventListener('click', async (e) => {
  const d = e.target.closest('[data-d]')?.dataset.d;
  if (!d) return;
  $$('#lanzar button').forEach((b) => { b.disabled = true; });
  $('#lanzar-info').textContent = 'Buscando…';
  try {
    const r = await resolver(desdeTexto(TABLEROS[d]), 'CERO', { estrategia: 'ANCHURA', maxVisitados: 3_000_000 }, (p) => { $('#lanzar-info').textContent = `Buscando… ${num(p.visitados)} tableros vistos`; });
    hechos.set(d, r);
    $('#lanzar-info').innerHTML = `Resuelto en ${r.longitud}. Ha mirado <strong>${num(r.visitados)}</strong> tableros en ${tiempo(r.ms)}.`;
    $('#lanzados').innerHTML = [...hechos].sort().map(([k, x]) => `<tr><td>${k}</td><td class="n">${num(x.expandidos)}</td><td class="n">${num(x.visitados)}</td><td class="n">${tiempo(x.ms)}</td></tr>`).join('');
  } catch (err) { $('#lanzar-info').textContent = err.message; } finally { $$('#lanzar button').forEach((b) => { b.disabled = false; }); }
});

/* ---------- Estimador ---------- */
const redondo = (n, unidad, plural = `${unidad}s`) => {
  const v = n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  return `${num(v)} ${v === 1 ? unidad : plural}`;
};
function duracion(s) {
  if (s < 1) return 'menos de 1 s';
  if (s < 90) return redondo(s, 'segundo');
  if (s < 5400) return redondo(s / 60, 'minuto');
  if (s < 172800) return redondo(s / 3600, 'hora');
  return redondo(s / 86400, 'día');
}
function memoria(b) {
  const u = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (b >= 1000 && i < 4) { b /= 1000; i++; }
  return `${num(b < 10 ? Math.round(b * 10) / 10 : Math.round(b))} ${u[i]}`;
}
function estimar() {
  const d = +$('#d').value;
  let n = NUEVOS[Math.min(d, 5)];
  for (let i = 5; i < d; i++) n *= NUEVOS[5] / NUEVOS[4];
  const tope = n > TOTAL;
  n = Math.min(n, TOTAL);
  $('#d-valor').textContent = d;
  $('#d-n').textContent = d <= 5 ? num(n) : `≈ ${n >= 1e12 ? `${num(Math.round(n / 1e11) / 10)} billones` : `${num(Math.round(n / 1e6))} millones`}`;
  $('#d-t').textContent = duracion(n / 1e6);
  $('#d-m').textContent = memoria(n * 12);
  $('#d-nota').textContent = d <= 5 ? 'Contado de forma exacta.' : tope
    ? 'A este ritmo ya habrías pasado por todos los tableros que existen, así que el número se queda ahí.'
    : 'Estimado: se supone que cada paso sigue multiplicando por 30,4, como el último que se ha contado.';
}
$('#d').addEventListener('input', estimar);
estimar();
