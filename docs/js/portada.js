import { $, LECCIONES, NIVELES, leer } from './curso.js';
import { Tablero } from './tablero.js';
import { desdeTexto } from './motor.js';

const { hechas } = leer();
const dos = (n) => String(n).padStart(2, '0');
$('#mapa').innerHTML = NIVELES.map((nivel, i) => `<section aria-label="Nivel ${i + 1}: ${nivel.nombre}">
  <h3>${nivel.nombre}<small>${nivel.lema}</small></h3>
  ${LECCIONES.filter((l) => l.nivel === i).map((l) => `<a class="f${i}" href="${l.url}"><b>${dos(l.n)}${hechas.includes(l.n) ? '<span class="hecha">✓ Hecha</span>' : ''}</b>${l.titulo}</a>`).join('')}
</section>`).join('');

const pendiente = LECCIONES.find((l) => !hechas.includes(l.n));
if (hechas.length) {
  $('#progreso').innerHTML = `<strong>Llevas ${hechas.length} de 16.</strong>`;
  if (pendiente) {
    $('#empezar').href = pendiente.url;
    $('#empezar').textContent = `Seguir por la ${dos(pendiente.n)}: ${pendiente.titulo}`;
  }
}

new Tablero($('#portada-tablero'), {
  tablero: desdeTexto('00020304010506070809101115121314'),
  botones: ['atras', 'reiniciar'],
  lectura: false,
  alPintar(b) {
    if (!b.historia.length) return;
    $('#portada-info').innerHTML = b.resuelto
      ? `<strong>Resuelto en ${b.historia.length}.</strong> ${b.historia.length === 2 ? 'Es el mínimo.' : 'Se puede en 2.'} Tienes más en los <a href="03-retos.html">retos</a>.`
      : `Llevas ${b.historia.length} ${b.historia.length === 1 ? 'movimiento' : 'movimientos'}. ${[...b.t].filter((x, i) => x === i).length} fichas en su sitio.`;
  },
  alPoner(b) { if (!b.historia.length) $('#portada-info').textContent = 'Toca una casilla: gira su fila y luego su columna.'; },
});
