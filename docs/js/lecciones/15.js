import { $, $$, REPO } from '../curso.js';
import { desdeTexto, mezclar, aTexto, tieneSolucion } from '../motor.js';

/* ---------- Mapa de clases ---------- */
const CLASES = {
  LoopoverApp: ['Puerta de entrada', 'Lee la orden que has escrito y llama a <code>verify</code>, <code>solve</code> o <code>pbd</code>.', ''],
  ComandoVerificar: ['Orden verify', 'Escribe los 32 sucesores de un tablero o aplica una lista de acciones.', '04'],
  ComandoBusqueda: ['Orden solve', 'Lee las opciones, crea la búsqueda y escribe la solución y las estadísticas.', ''],
  ComandoGenerarPBD: ['Orden pbd', 'Genera las tres tablas y las guarda en la carpeta <code>pbd/</code>.', '13'],
  Estado: ['El tablero', 'Los 64 bits y las 32 acciones. No cambia nunca: aplicar una acción devuelve otro <code>Estado</code>.', '12'],
  Sucesor: ['Acción, estado y coste', 'Tres datos juntos: qué acción se ha hecho, a qué tablero lleva y cuánto cuesta.', '04'],
  Nodo: ['Una parada del camino', 'Un estado, su padre, su coste y su valor. Siguiendo los padres se reconstruye la solución.', '05'],
  Frontera: ['Lo pendiente', 'Un montículo doble: da rápido el mejor nodo y también el peor, que es el que olvida SMA*.', '05'],
  Visitados: ['Lo ya visto', 'Tabla de tablero a mejor coste conocido.', '05'],
  Busqueda: ['El bucle', 'Las seis estrategias. Cambia la clave con la que se ordena la frontera.', '10'],
  Heuristicas: ['Pistas calculadas', 'Manhattan, su versión admisible y Permutaciones.', '08'],
  PBD: ['Una tabla', 'Localiza fichas, calcula el índice, y genera, guarda y lee la tabla.', '13'],
  HeuristicasPBD: ['Pistas de tabla', 'Combina las tablas de pares, impares y L.', '13'],
};
$('#clases').innerHTML = Object.keys(CLASES).map((c) => `<button type="button" class="boton" data-c="${c}">${c}</button>`).join('');
function ver(c) {
  const [t, texto, leccion] = CLASES[c];
  $$('#clases button').forEach((b) => b.classList.toggle('fuerte', b.dataset.c === c));
  $('#clase').innerHTML = `<p class="prueba">${c}: ${t.toLowerCase()}</p><p>${texto}</p>
    <p style="margin:0"><a href="${REPO}/blob/main/src/${c}.java">Ver ${c}.java</a>${leccion ? `. Explicado en la <a href="${document.querySelector(`[data-l="${leccion}"]`).getAttribute('href')}">lección ${leccion}</a>.` : ''}</p>`;
}
$('#clases').addEventListener('click', (e) => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) ver(c); });
ver('Busqueda');

/* ---------- Constructor de ordenes ---------- */
const campo = (id) => $(`#o-${id}`);
const CON_H = ['VORAZ', 'A_ESTRELLA', 'A_ESTRELLA_ACOTADA'];
const ADMISIBLES = ['CERO', 'MANHATTAN_ADMISIBLE', 'PARES_8', 'IMPARES_8', 'L_7', 'PBD_8', 'PBD_8_L'];
function construir() {
  const e = campo('e').value;
  const h = campo('h').value;
  $('#f-h').hidden = !CON_H.includes(e);
  $('#f-w').hidden = !['A_ESTRELLA', 'A_ESTRELLA_ACOTADA'].includes(e);
  $('#f-p').hidden = e !== 'PROFUNDIDAD';
  $('#f-c').hidden = e !== 'A_ESTRELLA_ACOTADA';
  const s = campo('s').value.trim();
  let aviso = '';
  try {
    if (!tieneSolucion(desdeTexto(s))) aviso = 'Este tablero es impar: no tiene solución y el programa buscaría en vano.';
  } catch (x) { aviso = x.message; }
  const w = campo('w').value;
  const orden = ['java -jar target/loopover.jar solve', `-s ${s}`, `-e ${e}`];
  if (CON_H.includes(e)) orden.push(`-h ${h}`);
  if (!$('#f-w').hidden && w !== '1') orden.push(`-w ${w}`);
  if (e === 'PROFUNDIDAD') orden.push(`-p ${campo('p').value}`);
  if (e === 'A_ESTRELLA_ACOTADA') orden.push(`-c ${campo('c').value}`);
  if (campo('m').value !== '0' && e !== 'A_ESTRELLA_ACOTADA') orden.push(`-m ${campo('m').value}`);
  orden.push('-v');
  $('#orden').textContent = orden.join(' ');
  const optima = e === 'ANCHURA' || e === 'COSTO_UNIFORME' || (e === 'A_ESTRELLA' && ADMISIBLES.includes(h) && w === '1');
  $('#orden-aviso').className = aviso ? 'estado-mal' : 'estado-info';
  $('#orden-aviso').textContent = aviso || (optima ? 'Si termina, la solución será la más corta.'
    : e === 'A_ESTRELLA_ACOTADA' ? 'Con memoria limitada, lee antes la lección 14.' : 'Esta combinación no garantiza la solución más corta.');
}
$$('#constructor input, #constructor select').forEach((x) => x.addEventListener('input', construir));
$('#o-azar').addEventListener('click', () => { campo('s').value = aTexto(mezclar(6).tablero); construir(); });
construir();
