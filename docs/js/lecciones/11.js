import { $, MOTIVOS, num, tiempo } from '../curso.js';
import { columnas, lineas } from '../graficos.js';
import { mezclar } from '../motor.js';
import { cancelar, resolver } from '../cliente.js';

/* ---------- Carrera en el navegador ---------- */
const TABLAS = 'PBD:0,1,2,3,4,5|10,11,12,13,14,15';
const CORREDORES = [
  ['A* con dos tablas de 6', 'A*\ntablas', TABLAS, 'A_ESTRELLA', 'var(--s1)'],
  ['A* con Manhattan admisible', 'A*\nadmisible', 'MANHATTAN_ADMISIBLE', 'A_ESTRELLA', 'var(--s2)'],
  ['Voraz con Manhattan', 'Voraz', 'MANHATTAN', 'VORAZ', 'var(--s3)'],
  ['Anchura', 'Anchura', 'CERO', 'ANCHURA', 'var(--s4)'],
  ['A* con Manhattan', 'A*\nManhattan', 'MANHATTAN', 'A_ESTRELLA', 'var(--s5)'],
];

$('#correr').addEventListener('click', async () => {
  const d = +$('#distancia').value;
  const estado = $('#estado');
  $('#correr').disabled = true;
  $('#parar').hidden = false;
  try {
    estado.textContent = 'Preparando las tablas y un tablero a la distancia pedida…';
    let t;
    let r;
    do {
      t = mezclar(d).tablero;
      r = await resolver(t, TABLAS);
    } while (r.longitud !== d);
    const filas = [];
    for (const [nombre, corto, h, estrategia, color] of CORREDORES) {
      estado.textContent = `Corre: ${nombre}…`;
      const x = await resolver(t, h, { estrategia, maxVisitados: 1_000_000 });
      filas.push({ nombre, corto, color, x });
      $('#resultados').innerHTML = filas.map((f) => `<tr><td>${f.nombre}</td><td class="n">${f.x.solucion ? `${f.x.longitud}${f.x.longitud === d ? ' ✓' : ''}` : 'retirado'}</td><td class="n">${num(f.x.expandidos)}</td><td class="n">${num(f.x.visitados)}</td><td class="n">${tiempo(f.x.ms)}</td></tr>`).join('');
      columnas($('#grafico'), {
        titulo: 'Tableros expandidos',
        sub: 'Menos es mejor. Los que se retiran habrían necesitado más de lo que se ve.',
        ejeX: '', ejeY: 'Expandidos', log: true, alto: 280, unidad: 'expandidos',
        datos: filas.map((f) => ({ x: f.corto, y: f.x.expandidos, color: f.color, nota: f.x.solucion ? `solución de ${f.x.longitud}` : `retirado: ${MOTIVOS[f.x.motivo]}` })),
      });
    }
    estado.innerHTML = `Listo. La marca ✓ indica que la solución es la más corta posible, de ${d}.`;
  } catch (e) {
    estado.textContent = e.message === 'cancelado' ? 'Carrera parada.' : e.message;
  } finally { $('#correr').disabled = false; $('#parar').hidden = true; }
});
$('#parar').addEventListener('click', cancelar);

/* ---------- Datos del programa Java ---------- */
const datos = await fetch('datos/resumen.json').then((r) => r.json());
const SERIES = [
  ['A_PBD_8_L', 'A* con PBD_8_L', 'var(--s1)'],
  ['A_MANHATTAN_ADMISIBLE', 'A* con Manhattan admisible', 'var(--s2)'],
  ['VORAZ_MANHATTAN', 'Voraz con Manhattan', 'var(--s3)'],
  ['ANCHURA', 'Anchura', 'var(--s4)'],
  ['A_MANHATTAN', 'A* con Manhattan', 'var(--s5)'],
];
const puntos = (c, campo) => datos[c].filter((x) => x[campo] !== null).map((x) => [x.d, x[campo], x.resueltos < x.n ? `${x.resueltos} de ${x.n} resueltos` : '']);
lineas($('#datos-expandidos'), {
  titulo: 'Tableros expandidos según la distancia a la meta',
  sub: 'Mediana de 20 tableros. Programa Java, límite de 3 millones de visitados.',
  ejeX: 'Distancia', ejeY: 'Expandidos', log: true, alto: 380,
  series: SERIES.map(([c, nombre, color]) => ({ nombre, color, puntos: puntos(c, 'expandidos') })),
});
lineas($('#datos-longitud'), {
  titulo: 'Longitud de la solución encontrada',
  sub: 'Media de los tableros resueltos. A* con PBD_8_L da siempre la más corta.',
  ejeX: 'Distancia', ejeY: 'Movimientos', alto: 340,
  series: SERIES.filter(([c]) => ['A_PBD_8_L', 'VORAZ_MANHATTAN', 'A_MANHATTAN'].includes(c)).map(([c, nombre, color]) => ({ nombre, color, puntos: puntos(c, 'longitud') })),
});
$('#tabla-pesos').innerHTML = [['1 (A* normal)', 'A_PBD_8_L'], ['1,5', 'A_PBD_8_L_w1.5'], ['2', 'A_PBD_8_L_w2.0'], ['3', 'A_PBD_8_L_w3.0']].map(([w, c]) => {
  const x = datos[c].at(-1);
  return `<tr><td>${w}</td><td class="n">${x.resueltos} de ${x.n}</td><td class="n">${x.optimas}</td><td class="n">${x.expandidos === null ? 'no termina' : num(Math.round(x.expandidos))}</td></tr>`;
}).join('');
