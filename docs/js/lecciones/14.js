import { $, $$, MOTIVOS, num, tiempo } from '../curso.js';
import { columnas } from '../graficos.js';
import { desdeTexto } from '../motor.js';
import { resolver } from '../cliente.js';

/* ---------- La mesa de cuatro huecos ---------- */
// vivos: nodo -> f. notas: lo que recuerda cada padre. Sigue a Busqueda.buscarAcotada().
const POS = { A: [200, 40], B: [105, 140], C: [295, 140], D: [55, 240], E: [155, 240], F: [245, 240], G: [345, 240] };
const PADRE = { B: 'A', C: 'A', D: 'B', E: 'B', F: 'C', G: 'C' };
const PASOS = [
  { titulo: '1. Se expande A', texto: 'Nacen B (4) y C (5). Hay 3 nodos en la mesa y cabe uno más.', vivos: { A: 3, B: 4, C: 5 }, activo: 'A' },
  { titulo: '2. Se expande B, el mejor', texto: 'Nace D (6) y la mesa se llena. Para que quepa E (7) hay que tirar la peor hoja: entre C (5) y D (6), cae <strong>D</strong>. B apunta «olvidé un 6».', vivos: { A: 3, B: 4, C: 5, E: 7 }, muertos: ['D'], notas: { B: 6 }, activo: 'B' },
  { titulo: '3. Se expande C, el mejor', texto: 'Para F (8) se tira <strong>E</strong>. B se queda sin hijos y vuelve a la frontera, ahora con <strong>f = 6</strong>, lo mejor que olvidó. Para G (9) se tira <strong>F</strong>, y C lo apunta.', vivos: { A: 3, B: 6, C: 5, G: 9 }, muertos: ['D', 'E', 'F'], notas: { B: 6, C: 8 }, activo: 'C' },
  { titulo: '4. Le toca otra vez a B', texto: 'B (6) es el mejor, así que vuelve a generar D y E: es una <strong>reexpansión</strong>. Para hacer sitio caen <strong>G</strong> y después C, que había vuelto con un 8. A apunta «olvidé un 8».', vivos: { A: 3, B: 6, D: 6, E: 7 }, muertos: ['C', 'F', 'G'], notas: { A: 8 }, activo: 'B' },
  { titulo: '5. Sale D, y es la meta', texto: 'Solución de coste 6. Se olvidó al principio, pero la nota de B permitió recuperarla. En ningún momento hubo más de 4 nodos en la mesa.', vivos: { A: 3, B: 6, D: 6, E: 7 }, muertos: ['C', 'F', 'G'], notas: { A: 8 }, activo: 'D', meta: true },
];
let k = 0;
function pintarMesa() {
  const p = PASOS[k];
  const muertos = p.muertos || [];
  const trozos = [];
  for (const [h, padre] of Object.entries(PADRE)) {
    if (!(h in p.vivos) && !muertos.includes(h)) continue;
    const vivo = h in p.vivos && padre in p.vivos;
    trozos.push(`<line x1="${POS[padre][0]}" y1="${POS[padre][1]}" x2="${POS[h][0]}" y2="${POS[h][1]}" stroke="var(--linea-fuerte)" stroke-width="${vivo ? 2.5 : 1.5}" stroke-dasharray="${vivo ? '' : '4 5'}"/>`);
  }
  for (const [n, [x, y]] of Object.entries(POS)) {
    const vivo = n in p.vivos;
    if (!vivo && !muertos.includes(n)) continue;
    const fondo = !vivo ? 'var(--hoja)' : n === p.activo ? (p.meta ? 'var(--bien)' : 'var(--accion)') : 'var(--fila-suave)';
    const tinta = !vivo ? 'var(--tinta-2)' : n === p.activo ? 'var(--accion-tinta)' : 'var(--tinta)';
    trozos.push(`<circle cx="${x}" cy="${y}" r="27" fill="${fondo}" stroke="${vivo ? 'var(--fila)' : 'var(--linea-fuerte)'}" stroke-width="2" stroke-dasharray="${vivo ? '' : '4 5'}"/>
      <text x="${x}" y="${y + (vivo ? -3 : 5)}" text-anchor="middle" font-size="15" font-weight="700" fill="${tinta}">${n}</text>
      ${vivo ? `<text x="${x}" y="${y + 15}" text-anchor="middle" font-size="14" fill="${tinta}">f = ${p.vivos[n]}</text>` : ''}
      ${p.notas?.[n] ? `<g><rect x="${x + 24}" y="${y - 42}" width="86" height="24" rx="5" fill="var(--t0)"/><text x="${x + 67}" y="${y - 25}" text-anchor="middle" font-size="13" fill="var(--tinta-ficha)">olvidé un ${p.notas[n]}</text></g>` : ''}`);
  }
  $('#mesa').innerHTML = `<svg viewBox="0 0 430 285" role="img" aria-label="Árbol con ${Object.keys(p.vivos).length} nodos en memoria" style="width:100%;height:auto;font-family:var(--texto)">${trozos.join('')}</svg>
    <p style="text-align:center;margin:0">En la mesa: <strong>${Object.keys(p.vivos).length} de 4</strong></p>`;
  $('#mesa-titulo').textContent = p.titulo;
  $('#mesa-texto').innerHTML = p.texto;
  $('#mesa-atras').disabled = k === 0;
  $('#mesa-adelante').disabled = k === PASOS.length - 1;
}
$('#mesa-atras').addEventListener('click', () => { k--; pintarMesa(); });
$('#mesa-adelante').addEventListener('click', () => { k++; pintarMesa(); });
pintarMesa();

/* ---------- Experimento con la capacidad ---------- */
const T = desdeTexto('12000102030506070409101108131415');
const hechos = new Map();
$('#capacidades').innerHTML = [50, 100, 200, 300, 500, 1000, 2000, 5000].map((c) => `<button class="boton" data-c="${c}">${num(c)}</button>`).join('') + '<button class="boton fuerte" data-c="todas">Probar todas</button>';

async function probar(c) {
  $('#sma-info').textContent = `Buscando con ${num(c)} nodos…`;
  const r = await resolver(T, 'MANHATTAN_ADMISIBLE', { capacidad: c, maxReexpansiones: 30_000 });
  hechos.set(c, r);
  $('#sma-info').innerHTML = r.solucion
    ? `Con <strong>${num(c)}</strong> nodos: solución de ${r.longitud} movimientos, con ${num(r.expandidos + r.reexpansiones)} expansiones contando las repetidas.`
    : `Con <strong>${num(c)}</strong> nodos no llega: ${MOTIVOS[r.motivo]}.`;
  const filas = [...hechos].sort((a, b) => a[0] - b[0]);
  $('#sma-tabla').innerHTML = filas.map(([n, x]) => `<tr><td class="n">${num(n)}</td><td class="n">${x.longitud ?? 'no llega'}</td><td class="n">${num(x.expandidos)}</td><td class="n">${num(x.reexpansiones)}</td><td class="n">${num(x.podas)}</td><td class="n">${tiempo(x.ms)}</td></tr>`).join('');
  columnas($('#sma-grafico'), {
    titulo: 'Trabajo repetido: reexpansiones según la memoria',
    ejeX: 'Nodos que caben', ejeY: 'Reexpansiones', unidad: 'reexpansiones', alto: 260,
    datos: filas.map(([n, x]) => ({ x: num(n), y: x.reexpansiones, nota: x.solucion ? `solución de ${x.longitud}` : 'sin solución' })),
  });
}
$('#capacidades').addEventListener('click', async (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c;
  if (!c) return;
  $$('#capacidades button').forEach((b) => { b.disabled = true; });
  try {
    const lista = c === 'todas' ? $$('#capacidades [data-c]').map((b) => +b.dataset.c).filter(Boolean) : [+c];
    for (const x of lista) await probar(x);
  } catch (err) { $('#sma-info').textContent = err.message; } finally { $$('#capacidades button').forEach((b) => { b.disabled = false; }); }
});
