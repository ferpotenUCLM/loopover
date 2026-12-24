/*
 * Contraste del motor JavaScript con valores obtenidos del programa Java 0.3.0
 * (ordenes verify y solve -v) y de sus pruebas JUnit.
 */
import { $ } from './curso.js';
import { ACCIONES, HEURISTICAS, META, PBD, PIEZAS_L, aBitboard, accionDesde, aplicar, aTexto, buscar, buscarAcotada, deshacer, desdeTexto, esMeta, intercambios, ordenColumnas, ordenFilas, sumas, textoAccion } from './motor.js';

let bien = 0;
let mal = 0;
function comprobar(nombre, esperado, obtenido) {
  const ok = String(esperado) === String(obtenido);
  if (ok) bien++; else mal++;
  $('#filas').insertAdjacentHTML('beforeend', `<tr><td>${nombre}</td><td style="overflow-wrap:anywhere">${esperado}</td><td style="overflow-wrap:anywhere">${obtenido}</td><td>${ok ? '✓' : '<strong>✗ distinto</strong>'}</td></tr>`);
  const r = $('#resumen');
  r.className = mal ? 'estado-mal' : 'estado-ok';
  r.innerHTML = mal ? `<strong>${mal} no coinciden</strong> y ${bien} sí.` : `<strong>✓ Las ${bien} comprobaciones coinciden.</strong>`;
}
const pausa = () => new Promise((r) => setTimeout(r));
const seguir = (t, s) => s.split(',').reduce((x, a) => aplicar(x, accionDesde(a)), t);

const HOJA = [
  // tablero, Σdf, Σdc, orden filas, orden columnas, Manhattan, admisible, permutaciones, indice pares, impares, L
  ['12010203080510150413060009071411', 14, 4, 0, 6, 18, 4, 6, 21643348, 4916308, 2325926],
  ['01140203040507061108100915001213', 2, 14, 6, 0, 16, 4, 6, 10142282, 669660, 1516200],
  ['02140012010307131106050410090815', 12, 20, 0, 0, 32, 5, 5, 3347010, 2952362, 1224260],
  ['08091311141202070015010305061004', 26, 10, 0, 1, 36, 7, 7, 29087629, 3070575, 447968],
  ['03120102060705100011080409131415', 6, 16, 1, 0, 22, 4, 4, 22039347, 4822721, 2326075],
];
const VALOR_L = [4, 5, 5, 4, 5];
const PARES = [0, 2, 4, 6, 8, 10, 12, 14];
const IMPARES = PARES.map((x) => x + 1);

comprobar('Bitboard del tablero resuelto', '0xFEDCBA9876543210', `0x${aBitboard(META).toString(16).toUpperCase()}`);
for (const [s, r] of [['02+', '03001402040501070809061112131015'], ['00+', '12000102030506070409101108131415'], ['02+,21-', '03051402040601070913110812001015'], ['00+,12-,31+', '12080702050010030406141115091301']]) {
  comprobar(`Aplicar ${s} al resuelto`, r, aTexto(seguir(META, s)));
}
comprobar('Orden de las acciones', '00+ 01+ 02+ 03+ 10+ … 33-', `${ACCIONES.slice(0, 5).map(textoAccion).join(' ')} … ${textoAccion(ACCIONES[31])}`);
comprobar('Deshacer cada acción devuelve la meta', 32, ACCIONES.filter((a) => esMeta(deshacer(aplicar(META, a), a))).length);
comprobar('Intercambios de cada acción', 6, [...new Set(ACCIONES.map((a) => intercambios(aplicar(META, a))))].join());

for (const [i, f] of HOJA.entries()) {
  const t = desdeTexto(f[0]);
  const { df, dc } = sumas(t);
  comprobar(`Tablero ${i + 1}: Σdf, Σdc, órdenes y heurísticas`, f.slice(1, 8).join(', '), [df, dc, ordenFilas(t), ordenColumnas(t), HEURISTICAS.MANHATTAN(t), HEURISTICAS.MANHATTAN_ADMISIBLE(t), HEURISTICAS.PERMUTACIONES(t)].join(', '));
  comprobar(`Tablero ${i + 1}: índices de pares, impares y L`, f.slice(8).join(', '), [PARES, IMPARES, PIEZAS_L].map((p) => new PBD(p).indice(t)).join(', '));
}

const T = desdeTexto('12000102030506070409101108131415');
const { MANHATTAN, MANHATTAN_ADMISIBLE, PERMUTACIONES } = HEURISTICAS;
const texto = (r) => `${r.longitud} movimientos, ${r.expandidos} expandidos, ${r.visitados} visitados`;
for (const [nombre, o, e] of [
  ['Voraz con Manhattan', { estrategia: 'VORAZ', h: MANHATTAN }, [5, 11, 337]],
  ['A* con Manhattan', { h: MANHATTAN }, [5, 74, 2367]],
  ['A* con Permutaciones', { h: PERMUTACIONES }, [5, 3673, 114353]],
  ['A* con Manhattan admisible', { h: MANHATTAN_ADMISIBLE }, [5, 4163, 129640]],
  ['Profundidad con límite 5', { estrategia: 'PROFUNDIDAD', profundidadMaxima: 5 }, [5, 509814, 509906]],
]) {
  await pausa();
  comprobar(nombre, texto({ longitud: e[0], expandidos: e[1], visitados: e[2] }), texto(buscar(T, o)));
}
for (const [capacidad, e, v, r] of [[300, 2902, 300, 1385], [500, 2012, 500, 506], [1000, 3890, 1000, 984], [5000, 4163, 5000, 0]]) {
  await pausa();
  const x = buscarAcotada(T, { h: MANHATTAN_ADMISIBLE, capacidad });
  comprobar(`SMA* con ${capacidad} nodos`, `${texto({ longitud: 5, expandidos: e, visitados: v })}, ${r} reexpansiones`, `${texto(x)}, ${x.reexpansiones} reexpansiones`);
}

$('#larga').addEventListener('click', async () => {
  $('#larga').disabled = true;
  $('#larga').textContent = 'Generando la tabla…';
  const { generarTabla } = await import('./cliente.js');
  const r = await generarTabla(PIEZAS_L);
  const p = new PBD(PIEZAS_L);
  p.datos = r.datos;
  comprobar('Tabla L: entradas a cada distancia', '1, 32, 931, 24636, 497503, 2781873, 298624', r.niveles.join(', '));
  comprobar('Tabla L: valor de los 5 tableros', VALOR_L.join(', '), HOJA.map((f) => p.valor(desdeTexto(f[0]))).join(', '));
  const x = buscar(T, { h: (t) => p.valor(t) });
  comprobar('A* con L_7', texto({ longitud: 5, expandidos: 1081, visitados: 33738 }), texto(x));
  $('#larga').textContent = 'Tabla L comprobada';
});
