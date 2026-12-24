import { $, $$ } from '../curso.js';
import { Tablero, fichita } from '../tablero.js';
import { aBitboard, mezclar } from '../motor.js';

const HEX = '0123456789ABCDEF';
const TODO = (1n << 64n) - 1n;
const cifras = (b) => Array.from({ length: 16 }, (_, i) => Number((b >> BigInt(4 * i)) & 15n));

/** Dibuja los 64 bits como 16 cifras hexadecimales, con la casilla 15 a la izquierda. */
function registro(b, { viva = null, dentro = null, casillas = false } = {}) {
  const c = cifras(b);
  return `<div class="reg64">${Array.from({ length: 16 }, (_, k) => {
    const i = 15 - k;
    return `<div data-i="${i}" class="${i === viva ? 'viva' : ''} ${dentro && !dentro.includes(i) ? 'cero' : ''}">${HEX[c[i]]}${casillas ? `<small>${i}</small>` : ''}</div>`;
  }).join('')}</div>`;
}
const hex = (b) => `0x${b.toString(16).toUpperCase().padStart(16, '0')}`;

/* ---------- Leer una casilla ---------- */
let casilla = 6;
let tablero = null;
tablero = new Tablero($('#tablero'), {
  tablero: mezclar(3).tablero,
  mandos: false,
  lectura: false,
  alPulsar(i) { casilla = i; pintar(); return false; },
  alPintar: () => pintar(),
});
function pintar() {
  if (!tablero) return;
  const b = aBitboard(tablero.t);
  const x = tablero.t[casilla];
  tablero.elegir(x);
  $('#hex').textContent = hex(b);
  $('#registro').innerHTML = registro(b, { viva: casilla, casillas: true });
  $('#leer').innerHTML = `Casilla ${casilla} (fila ${casilla >> 2}, columna ${casilla & 3}): empuja ${casilla * 4} bits y quédate con los 4 últimos.<br>
    <code>(bitboard >>> ${casilla * 4}) & 15</code> = ${x} → ${fichita(x, 'mini')}`;
}
$('#registro').addEventListener('pointerover', (e) => {
  const i = e.target.closest('[data-i]')?.dataset.i;
  if (i !== undefined && +i !== casilla) { casilla = +i; pintar(); }
});
$('#otro').addEventListener('click', () => tablero.poner(mezclar(3).tablero));
pintar();

/* ---------- Girar con mascaras ---------- */
function pasos() {
  const linea = +$('#linea').value;
  const mas = $('[name="sentido"]:checked').value === '+';
  const esFila = $('[name="que"]:checked').value === 'fila';
  const b = aBitboard(tablero.t);
  const L = BigInt(linea);
  const mascara = esFila ? 0xffffn << (16n * L) : 0x000f000f000f000fn << (4n * L);
  const retorno = 15n << (esFila ? 16n * L : 4n * L);
  const [corto, largo] = esFila ? [4n, 12n] : [16n, 48n];
  const extraida = b & mascara;
  const avanza = mas ? (extraida << corto) & mascara & TODO : (extraida >> corto) & mascara;
  const vuelve = mas ? (extraida >> largo) & retorno : (extraida << largo) & (retorno << largo) & TODO;
  const resultado = (b & ~mascara & TODO) | avanza | vuelve;
  const [f1, f2] = mas ? ['<<', '>>>'] : ['>>>', '<<'];
  const nombre = esFila ? 'la fila' : 'la columna';
  // Casillas con contenido en cada paso: un 0 puede ser la ficha 00.
  const casillas = [0, 1, 2, 3].map((k) => (esFila ? 4 * linea + k : 4 * k + linea));
  const llega = mas ? casillas[0] : casillas[3];
  const dentro = [null, casillas, casillas.filter((i) => i !== llega), [llega], null];
  $('#pasos').innerHTML = [
    ['El tablero', b, 'bitboard'],
    [`1. Tapa todo menos ${nombre}`, extraida, 'extraida = bitboard & mascara'],
    ['2. Tres fichas avanzan un puesto', avanza, `(extraida ${f1} ${corto}) & mascara`],
    ['3. La cuarta da la vuelta', vuelve, `(extraida ${f2} ${largo}) & retorno`],
    ['4. Junta las piezas con el resto del tablero', resultado, '(bitboard & ~mascara) | rotada'],
  ].map(([t, v, c], k) => `<div><p><strong>${t}</strong> <code>${c.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></p>${registro(v, { dentro: dentro[k] })}</div>`).join('');
}
$$('[name="que"], [name="sentido"], #linea').forEach((x) => x.addEventListener('change', pasos));
$('#otro').addEventListener('click', () => setTimeout(pasos, 50));
pasos();
