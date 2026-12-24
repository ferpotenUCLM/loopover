import { $, $$ } from '../curso.js';
import { Tablero, describir, fichita } from '../tablero.js';
import { ACCIONES, META, DESTINO, aTexto, mezclar, partes } from '../motor.js';

const hechas = new Set();
new Tablero($('#tablero'), {
  botones: ['reiniciar'],
  alPintar: (b) => { $('#texto-tablero').textContent = aTexto(b.t); },
  alMover({ accion }) {
    const { columna, mas } = partes(accion);
    hechas.add(0);
    if (!mas) hechas.add(1);
    if (mas && columna === 3) hechas.add(2);
    $$('#misiones li').forEach((li, i) => {
      if (hechas.has(i) && !li.dataset.ya) { li.dataset.ya = 1; li.insertAdjacentHTML('beforeend', ' <strong>✓ Hecho</strong>'); }
    });
    if (hechas.size === 3) $('#misiones-ok').textContent = 'Las tres hechas. Ya has visto que por el borde derecho se vuelve a entrar por la izquierda.';
  },
});

/* ---------- ¿Donde acaba? ---------- */
let pregunta = null;
let racha = 0;
let mejor = 0;
const adivina = new Tablero($('#adivina'), {
  mandos: false,
  alPulsar(i) {
    if (!pregunta || pregunta.contestada) return false;
    pregunta.contestada = true;
    const destino = DESTINO[pregunta.accion][pregunta.casilla];
    const bien = i === destino;
    racha = bien ? racha + 1 : 0;
    mejor = Math.max(mejor, racha);
    $('#racha').textContent = racha;
    $('#mejor').textContent = mejor;
    const r = $('#resultado-adivina');
    r.className = bien ? 'estado-ok' : 'estado-mal';
    r.innerHTML = `<strong>${bien ? 'Sí.' : 'No.'}</strong> Acaba en la fila ${destino >> 2}, columna ${destino & 3}. Míralo en el tablero.`;
    adivina.mover(pregunta.accion, { velocidad: 750 });
    return false;
  },
});

async function nueva() {
  const { tablero } = mezclar(Math.min(racha, 3));
  const accion = ACCIONES[Math.floor(Math.random() * 32)];
  // Una de las siete fichas que se mueven o, a veces, una que no.
  const mueven = [...META].filter((i) => DESTINO[accion][i] !== i);
  const quietas = [...META].filter((i) => DESTINO[accion][i] === i);
  const grupo = Math.random() < 0.15 ? quietas : mueven;
  const casilla = grupo[Math.floor(Math.random() * grupo.length)];
  await adivina.poner(tablero);
  pregunta = { accion, casilla };
  adivina.elegir(tablero[casilla]);
  $('#pregunta-adivina').innerHTML = `¿Dónde acaba la ficha ${fichita(tablero[casilla], 'mini')}?`;
  const r = $('#resultado-adivina');
  r.className = 'estado-info';
  r.innerHTML = `Movimiento ${describir(accion)}.`;
}
$('#otra').addEventListener('click', nueva);
nueva();
