import { $, leer, guardar } from '../curso.js';
import { Tablero, describir } from '../tablero.js';
import { desdeTexto, textoAccion } from '../motor.js';
import { resolver } from '../cliente.js';

/** Tableros con su minimo, comprobado con el programa Java (A* con PBD_8_L). */
const RETOS = [
  ['00010215040506030708091012131411', 1], ['00010603040510070914110812130215', 1],
  ['00010203040506070810111215091314', 2], ['00020304010506070809101115121314', 2],
  ['00010512041006070809031113140215', 3], ['00050203090611070813100412011415', 3],
  ['00010214120603050813100715040911', 4], ['00011504051011060809120313021407', 4],
  ['00120103090506041407021008131115', 5], ['02130601080407101205141100091503', 5],
  ['00090315061307010411051408120210', 6], ['01020311080907050612141000041315', 7],
  ['00010511120708150409021014130603', 8],
];
// Dos tablas pequeñas bastan para que las pistas sean rapidas.
const GUIA = 'PBD:0,1,2,3,4,5|10,11,12,13,14,15';

let actual = 0;
let pistas = 0;
let acabado = false;
const reto = new Tablero($('#reto'), {
  tablero: desdeTexto(RETOS[0][0]),
  botones: ['atras', 'reiniciar'],
  alPintar(b) {
    $('#reto-mov').textContent = b.historia.length;
    if (b.resuelto && b.historia.length && !acabado) terminar(b.historia.length);
  },
  alPoner() { if (!reto.resuelto) acabado = false; },
});

const ESTRELLAS = ['', '★', '★★', '★★★'];
function terminar(movimientos) {
  acabado = true;
  const minimo = RETOS[actual][1];
  const e = pistas === 0 && movimientos === minimo ? 3 : pistas || movimientos <= minimo + 3 ? 2 : 1;
  const { retos } = leer();
  if (e > (retos[actual] || 0)) guardar({ retos: { ...retos, [actual]: e } });
  const r = $('#reto-info');
  r.className = 'estado-ok';
  r.innerHTML = `<strong>Resuelto en ${movimientos}. ${ESTRELLAS[e]}</strong> ${movimientos === minimo ? 'Es el mínimo.' : `Se puede en ${minimo}.`}`;
  listar();
}

function listar() {
  const { retos } = leer();
  $('#niveles').innerHTML = RETOS.map(([, m], i) => `<button type="button" data-i="${i}" aria-current="${i === actual}">
    ${i + 1}<small>${m === 1 ? '1 mov.' : `${m} mov.`}</small><small aria-label="${retos[i] || 0} estrellas">${ESTRELLAS[retos[i] || 0] || '☆'}</small></button>`).join('');
}

function abrir(i) {
  actual = i;
  pistas = 0;
  acabado = false;
  $('#reto-titulo').textContent = `Reto ${i + 1}`;
  $('#reto-min').textContent = RETOS[i][1];
  const r = $('#reto-info');
  r.className = 'estado-info';
  r.textContent = '';
  reto.poner(desdeTexto(RETOS[i][0]));
  $('#siguiente').hidden = i === RETOS.length - 1;
  listar();
}

$('#niveles').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) abrir(+b.dataset.i);
});
$('#siguiente').addEventListener('click', () => abrir(actual + 1));
$('#pista').addEventListener('click', async () => {
  if (reto.resuelto) return;
  const boton = $('#pista');
  const r = $('#reto-info');
  boton.disabled = true;
  r.className = 'estado-info';
  r.textContent = 'Buscando con A*…';
  const pedido = reto.t;
  try {
    let s = await resolver(pedido, GUIA, { maxVisitados: 1_500_000 });
    if (!s.solucion) s = await resolver(pedido, GUIA, { maxVisitados: 1_500_000, peso: 2 });
    if (reto.t !== pedido) { r.textContent = 'El tablero ha cambiado. Pide otra pista.'; return; }
    if (!s.solucion) { r.textContent = 'Te has alejado demasiado para buscar aquí. Usa «Volver atrás».'; return; }
    pistas++;
    r.innerHTML = `Prueba ${describir(s.solucion[0])}. Desde aquí se resuelve en ${s.longitud}.`;
    reto.guiar((s.solucion[0] & 3) * 4 + ((s.solucion[0] >> 2) & 3), textoAccion(s.solucion[0])[2] === '+');
  } catch (e) { r.textContent = e.message; } finally { boton.disabled = false; }
});

abrir(0);
