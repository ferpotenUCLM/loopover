import { $ } from '../curso.js';
import { Tablero, fichita } from '../tablero.js';
import { META, ciclos, aplicar, codigo } from '../motor.js';

/* ---------- El orden importa ---------- */
const reves = new Tablero($('#reves'), { quieto: true });
const normal = new Tablero($('#normal'), {
  alPulsar(i, mas) {
    const a = codigo(i >> 2, i & 3, mas);
    Promise.all([normal.mover(a, { velocidad: 550 }), reves.mover(a, { velocidad: 550, alReves: true })]).then(comparar);
    return false;
  },
});
function comparar() {
  const distintas = [...normal.t].filter((x, i) => x !== reves.t[i]).length;
  $('#diferencia').innerHTML = distintas
    ? `Hay <strong>${distintas} casillas distintas</strong> entre los dos tableros.`
    : 'Ahora mismo son iguales.';
}
$('#igualar').addEventListener('click', async () => {
  await Promise.all([normal.poner(META), reves.poner(META)]);
  $('#diferencia').textContent = 'Vuelven a ser iguales.';
});

/* ---------- Siete fichas ---------- */
const cuenta = new Tablero($('#cuenta'), {
  alPulsar(i, mas) {
    girar(codigo(i >> 2, i & 3, mas), (i >> 2) * 4 + (((i & 3) + (mas ? 3 : 1)) & 3));
    return false;
  },
});
async function girar(a, cruce) {
  await cuenta.poner(META);
  cuenta.elegir(cruce);
  await cuenta.mover(a, { velocidad: $('#lento').checked ? 900 : 190 });
  // ciclos() recorre las casillas al reves de como viajan las fichas.
  const viaje = ciclos(aplicar(META, a))[0].reverse();
  $('#cuenta-titulo').textContent = `Se han movido ${viaje.length} fichas`;
  $('#cuenta-texto').innerHTML = `La ficha marcada, ${fichita(cruce, 'mini')}, es la que se ha movido dos veces. Cada ficha ha ocupado el sitio de la siguiente:`;
  $('#ciclo').innerHTML = [...viaje, viaje[0]].map((x, k) => `<li>${k ? '→ ' : ''}${fichita(x, 'mini')}</li>`).join('');
}
