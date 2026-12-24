import { $, $$, NOMBRES } from '../curso.js';
import { MapaMini, ACCIONES_MINI, META_MINI, aplicarMini, nodoMini } from '../mapa-mini.js';

const REGLAS = {
  ANCHURA: 'Sale primero el tablero <strong>menos profundo</strong>. Si hay empate, el que llegó antes.',
  PROFUNDIDAD: 'Sale primero el tablero <strong>más profundo</strong>. Si hay empate, el que llegó antes. Límite de profundidad: 6.',
  COSTO_UNIFORME: 'Sale primero el de <strong>menor coste acumulado</strong>. Comprueba la meta al sacarlo, no al descubrirlo.',
};
const LIMITE = 6;

/** El mismo bucle que Busqueda.buscarGrafo(), guardando una foto por paso. */
function ejecutar(inicio, estrategia) {
  const alGenerar = estrategia !== 'COSTO_UNIFORME';
  const clave = (g) => (estrategia === 'PROFUNDIDAD' ? -g : g);
  const mejorG = new Map([[inicio, 0]]);
  const expandidos = new Set();
  let frontera = [{ e: inicio, g: 0, orden: 0, camino: [] }];
  let orden = 0;
  let n = 0;
  const fotos = [];
  const foto = (x) => fotos.push({ frontera: frontera.map((f) => ({ ...f, clave: clave(f.g) })), expandidos: new Set(expandidos), n, visitados: mejorG.size, ...x });
  foto({ titulo: 'Inicio', texto: 'En la frontera solo está el tablero de salida.' });
  if (inicio === META_MINI) { foto({ titulo: 'Meta', texto: 'El tablero de salida ya está resuelto.', actual: inicio, camino: [], fin: true }); return fotos; }
  while (frontera.length) {
    frontera.sort((a, b) => clave(a.g) - clave(b.g) || a.orden - b.orden);
    const x = frontera.shift();
    if (x.g > mejorG.get(x.e)) continue;
    if (!alGenerar && x.e === META_MINI) {
      foto({ titulo: `Meta en ${x.g} movimientos`, texto: 'Ha salido la meta de la frontera. Como sale el más barato, ya no puede haber un camino mejor.', actual: x.e, camino: x.camino, fin: true });
      return fotos;
    }
    if (x.g >= LIMITE) continue;
    n++;
    expandidos.add(x.e);
    const notas = [];
    let final = null;
    for (const a of ACCIONES_MINI) {
      const h = aplicarMini(x.e, a);
      const camino = [...x.camino, [x.e, a]];
      if (alGenerar && h === META_MINI) { final = camino; notas.push(`${a}: ¡es la meta!`); break; }
      if (alGenerar && x.g + 1 >= LIMITE) { notas.push(`${a}: en el límite`); continue; }
      if ((mejorG.get(h) ?? Infinity) <= x.g + 1) { notas.push(`${a}: ya visitado`); continue; }
      notas.push(`${a}: ${mejorG.has(h) ? 'mejor camino, se reabre' : 'nuevo'}`);
      mejorG.set(h, x.g + 1);
      frontera.push({ e: h, g: x.g + 1, orden: ++orden, camino });
    }
    frontera.sort((a, b) => clave(a.g) - clave(b.g) || a.orden - b.orden);
    foto({ titulo: `Paso ${n}: expandir ${nodoMini(x.e, 'style="vertical-align:middle;margin-left:.3rem"')}`, texto: `Estaba a profundidad ${x.g}. Sus sucesores:<br>${notas.join('<br>')}`, actual: x.e });
    if (final) { foto({ titulo: `Meta en ${final.length} movimientos`, texto: `${n} tableros expandidos y ${mejorG.size} visitados.`, camino: final, actual: META_MINI, fin: true }); return fotos; }
  }
  return fotos;
}

let inicio = '1032';
let estrategia = 'ANCHURA';
let fotos = [];
let k = 0;
let reloj = null;
const mapa = new MapaMini($('#mapa'), { alPulsar: (e) => { inicio = e; reiniciar(); } });

function pintar() {
  const f = fotos[k];
  $('#paso-titulo').innerHTML = f.titulo;
  $('#paso-texto').innerHTML = f.texto;
  $('#frontera').innerHTML = f.frontera.length
    ? f.frontera.map((x) => `<li style="text-align:center">${nodoMini(x.e)}<br><small>valor ${String(x.clave).replace('-', '−')}</small></li>`).join('')
    : '<li>vacía</li>';
  mapa.marcar({ actual: f.actual, frontera: new Set(f.frontera.map((x) => x.e)), expandidos: f.expandidos, camino: f.fin ? f.camino : [] });
  $('#atras').disabled = k === 0;
  $('#adelante').disabled = k === fotos.length - 1;
  if (k === fotos.length - 1) parar();
}
function parar() { clearInterval(reloj); reloj = null; $('#auto').textContent = 'Reproducir'; }
function reiniciar() {
  parar();
  fotos = ejecutar(inicio, estrategia);
  k = 0;
  $('#regla').innerHTML = REGLAS[estrategia];
  pintar();
  $('#comparacion').innerHTML = Object.keys(REGLAS).map((s) => {
    const u = ejecutar(inicio, s).at(-1);
    return `<tr class="${s === estrategia ? 'destaca' : ''}"><td>${NOMBRES[s]}</td><td class="n">${u.camino.length}</td><td class="n">${u.n}</td><td class="n">${u.visitados}</td></tr>`;
  }).join('');
}
$$('#estrategia input').forEach((r) => r.addEventListener('change', () => { estrategia = r.value; reiniciar(); }));
$('#adelante').addEventListener('click', () => { k = Math.min(k + 1, fotos.length - 1); pintar(); });
$('#atras').addEventListener('click', () => { parar(); k = Math.max(0, k - 1); pintar(); });
$('#auto').addEventListener('click', () => {
  if (reloj) { parar(); return; }
  if (k === fotos.length - 1) { k = 0; pintar(); }
  $('#auto').textContent = 'Parar';
  reloj = setInterval(() => { k++; pintar(); }, 1500);
});
reiniciar();
