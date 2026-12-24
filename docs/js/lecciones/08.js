import { $, $$ } from '../curso.js';
import { Tablero, fichita } from '../tablero.js';
import { lineas } from '../graficos.js';
import { HEURISTICAS, META, deshacer, accionDesde, distanciaColumna, distanciaFila, mezclar, sumas } from '../motor.js';

/* ---------- Medir una ficha ---------- */
let modo = 'medir';
const tablero = new Tablero($('#tablero'), {
  tablero: mezclar(3).tablero,
  alPulsar(i) {
    if (modo === 'mover') { tablero.elegir(null); return true; }
    medir(i);
    return false;
  },
  alPintar(b) {
    const { df, dc } = sumas(b.t);
    $('#df').textContent = df;
    $('#dc').textContent = dc;
  },
});
function medir(i) {
  const x = tablero.t[i];
  const [df, dc] = [distanciaFila(i, x), distanciaColumna(i, x)];
  tablero.elegir(x);
  const n = (k, uno, varios) => (k === 1 ? `1 ${uno}` : `${k} ${varios}`);
  $('#ficha-titulo').innerHTML = `Ficha ${fichita(x, 'mini')}: ${df + dc === 0 ? 'en su sitio' : `le faltan ${df + dc}`}`;
  $('#ficha-texto').innerHTML = `Está en la fila ${i >> 2} y tiene que ir a la ${x >> 2}: <span class="txt-fila">${n(df, 'fila', 'filas')}</span>.<br>
    Está en la columna ${i & 3} y tiene que ir a la ${x & 3}: <span class="txt-columna">${n(dc, 'columna', 'columnas')}</span>.`;
}
$$('[name="modo"]').forEach((r) => r.addEventListener('change', () => { modo = r.value; }));
$('#mezcla').addEventListener('click', () => { tablero.elegir(null); tablero.poner(mezclar(4).tablero); });
medir(5);

new Tablero($('#cerca'), { quieto: true, lectura: false, peque: true, tablero: deshacer(META, accionDesde('12+')) });

/* ---------- Marcadores ---------- */
let historial = [];
const marcador = new Tablero($('#marcador'), {
  tablero: mezclar(4).tablero,
  botones: ['atras', 'reiniciar'],
  alPintar(b) {
    const h = HEURISTICAS.MANHATTAN_ADMISIBLE(b.t);
    $('#h-man').textContent = HEURISTICAS.MANHATTAN(b.t);
    $('#h-adm').textContent = h;
    $('#h-per').textContent = HEURISTICAS.PERMUTACIONES(b.t);
    historial = historial.slice(0, b.historia.length);
    historial.push(h);
    lineas($('#historial'), {
      titulo: 'Manhattan admisible, movimiento a movimiento',
      ejeX: 'Movimientos',
      alto: 190,
      series: [{ nombre: 'h', color: 'var(--s1)', puntos: historial.map((y, x) => [x, y]).slice(-15) }],
    });
  },
});
$('#marcador-otro').addEventListener('click', () => marcador.poner(mezclar(4).tablero));
