import { $ } from '../curso.js';
import { Tablero } from '../tablero.js';
import { MapaMini, ACCIONES_MINI, DISTANCIA_MINI, META_MINI, aplicarMini, nodoMini } from '../mapa-mini.js';
import { ACCIONES, aplicar, aTexto, desdeTexto, textoAccion } from '../motor.js';

/* ---------- Mapa de 2x2 ---------- */
let estado = '1032';
let pasos = 0;
const mapa = new MapaMini($('#mapa'), { alPulsar: empezar });

$('#mini').innerHTML = `<div style="zoom:2.6" id="mini-tablero"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem">${ACCIONES_MINI.map((a) => `<button class="boton" data-a="${a}">fila ${a[0]}, columna ${a[1]}</button>`).join('')}</div>`;

function pintar() {
  $('#mini-tablero').innerHTML = nodoMini(estado);
  mapa.marcar({ actual: estado });
  const d = DISTANCIA_MINI.get(estado);
  $('#mini-info').innerHTML = estado === META_MINI
    ? `<strong>Meta.</strong> ${pasos ? `Has llegado en ${pasos} ${pasos === 1 ? 'paso' : 'pasos'}.` : ''}`
    : `Estás a ${d} ${d === 1 ? 'paso' : 'pasos'} de la meta. Llevas ${pasos}.`;
}
function empezar(e) { estado = e; pasos = 0; pintar(); }
$('#mini').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-a]')?.dataset.a;
  if (!a) return;
  if (estado === META_MINI) pasos = 0;
  estado = aplicarMini(estado, a);
  pasos++;
  pintar();
});
$('#mini-azar').addEventListener('click', () => {
  const otros = [...DISTANCIA_MINI.keys()].filter((e) => e !== META_MINI && e !== estado);
  empezar(otros[Math.floor(Math.random() * otros.length)]);
});
pintar();

/* ---------- Salida de verify ---------- */
const sucesor = new Tablero($('#sucesor'), {
  botones: ['reiniciar'],
  alPintar(b) {
    $('#texto').value = aTexto(b.t);
    $('#texto-error').textContent = '';
    $('#salida').textContent = ACCIONES.map((a) => `(${textoAccion(a)},${aTexto(aplicar(b.t, a))},1.0)`).join('\n');
  },
});
$('#texto').addEventListener('input', () => {
  const texto = $('#texto').value;
  try { sucesor.poner(desdeTexto(texto)); } catch (e) { $('#texto-error').textContent = e.message; }
});
