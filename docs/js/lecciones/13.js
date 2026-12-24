import { $, $$, num, tiempo } from '../curso.js';
import { Tablero, fichita } from '../tablero.js';
import { columnas } from '../graficos.js';
import { HEURISTICAS, PBD, PIEZAS_L, mezclar } from '../motor.js';
import { generarTabla, resolver } from '../cliente.js';

let piezas = [0, 1, 2, 3];
let tabla = null; // PBD con datos, si se ha generado para este patron

/* ---------- Elegir el patron ---------- */
$('#elige').innerHTML = Array.from({ length: 16 }, (_, i) => `<button type="button" class="fichita f${i >> 2}" data-p="${i}" aria-pressed="false">${String(i).padStart(2, '0')}</button>`).join('');
$('#elige').addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]');
  if (!b) return;
  const p = +b.dataset.p;
  const nuevas = piezas.includes(p) ? piezas.filter((x) => x !== p) : [...piezas, p];
  if (nuevas.length < 2 || nuevas.length > 7) { $('#aviso').textContent = 'El patrón tiene que tener entre 2 y 7 fichas.'; return; }
  elegir(nuevas);
});
$$('[data-patron]').forEach((b) => b.addEventListener('click', () => elegir(b.dataset.patron === 'L' ? PIEZAS_L : b.dataset.patron.split(',').map(Number))));

let tablero = null;
tablero = new Tablero($('#tablero'), { tablero: mezclar(3).tablero, alPintar: () => contar() });
$('#mezcla').addEventListener('click', () => tablero.poner(mezclar(4).tablero));
$('#destapar').addEventListener('change', tapar);
function tapar() {
  tablero.tapar($('#destapar').checked ? [] : Array.from({ length: 16 }, (_, i) => i).filter((i) => !piezas.includes(i)));
}

function elegir(p) {
  piezas = [...p].sort((a, b) => a - b);
  tabla = null;
  $('#aviso').textContent = '';
  $$('#elige button').forEach((b) => b.setAttribute('aria-pressed', piezas.includes(+b.dataset.p)));
  const { tamanno } = new PBD(piezas);
  $('#tam').textContent = num(tamanno);
  $('#tam-formula').textContent = Array.from({ length: piezas.length - 1 }, (_, i) => 15 - i).join(' × ');
  $('#generar').disabled = false;
  $('#generar-info').textContent = piezas.length === 7 ? 'Con 7 fichas son 3,6 millones de entradas: tarda unos 10 segundos.' : '';
  $('#niveles').innerHTML = '';
  $('#niveles').className = '';
  $('#uso').hidden = true;
  tapar();
}

/* ---------- Trasladar e indice de Lehmer ---------- */
function contar() {
  if (!tablero) return;
  const p = tabla || new PBD(piezas);
  const t = tablero.t;
  const casillas = p.normalizar(t);
  const fija = piezas[0];
  const c0 = [...t].indexOf(fija);
  const baja = ((fija >> 2) - (c0 >> 2)) & 3;
  const dcha = ((fija & 3) - (c0 & 3)) & 3;
  $('#traslada').innerHTML = baja || dcha
    ? `La ficha fija, ${fichita(fija, 'mini')}, está en la casilla ${c0}. Se empuja todo el tablero <strong>${baja}</strong> ${baja === 1 ? 'fila' : 'filas'} hacia abajo y <strong>${dcha}</strong> ${dcha === 1 ? 'columna' : 'columnas'} a la derecha.`
    : `La ficha fija, ${fichita(fija, 'mini')}, ya está en su casilla. No hay que empujar nada.`;
  const rejilla = Array(16).fill(null);
  casillas.forEach((c, i) => { rejilla[c] = piezas[i]; });
  $('#normalizado').innerHTML = rejilla.map((x) => (x === null ? '<span class="fichita mini" style="background:var(--hundido);box-shadow:none;color:var(--tinta-2)">·</span>' : fichita(x, 'mini'))).join('');
  let indice = 0;
  const ocupadas = [casillas[0]];
  $('#lehmer').innerHTML = piezas.slice(1).map((x, i) => {
    const c = casillas[i + 1];
    const antes = ocupadas.filter((o) => o < c);
    const digito = c - antes.length;
    indice += digito * p.coefs[i];
    ocupadas.push(c);
    return `<tr><td>${fichita(x, 'mini')}</td><td class="n">${c}</td><td class="n">${antes.length}</td><td class="n"><strong>${digito}</strong></td><td class="n">${num(p.coefs[i])}</td><td class="n">${num(digito * p.coefs[i])}</td></tr>`;
  }).join('');
  $('#indice').textContent = num(indice);
  $('#valor').textContent = tabla ? tabla.datos[indice] : '¿?';
  $('#valor-adm').textContent = HEURISTICAS.MANHATTAN_ADMISIBLE(t);
}

/* ---------- Generar ---------- */
$('#generar').addEventListener('click', async () => {
  const p = [...piezas];
  const boton = $('#generar');
  boton.disabled = true;
  $('#generar-info').textContent = 'Generando desde la meta hacia atrás…';
  try {
    const r = await generarTabla(p, (x) => { $('#generar-info').textContent = `Distancia ${x.nivel}: ${num(x.hechos)} de ${num(x.total)} entradas`; });
    if (p.join() !== piezas.join()) return;
    tabla = new PBD(p);
    tabla.datos = r.datos;
    const media = r.niveles.reduce((s, n, d) => s + n * d, 0) / r.tamanno;
    $('#generar-info').innerHTML = `<strong>Tabla lista:</strong> ${num(r.tamanno)} entradas en ${tiempo(r.ms)}. Distancia media: ${media.toLocaleString('es-ES', { maximumFractionDigits: 2 })}.`;
    columnas($('#niveles'), {
      titulo: 'Cuántas entradas hay a cada distancia', ejeX: 'Distancia del patrón a su sitio', ejeY: 'Entradas', unidad: 'entradas', alto: 260,
      datos: r.niveles.map((y, x) => ({ x, y })),
    });
    contar();
    $('#uso').hidden = false;
  } catch (e) { $('#generar-info').textContent = e.message; } finally { boton.disabled = tabla !== null; }
});

/* ---------- Usarla en A* ---------- */
$('#probar').addEventListener('click', async () => {
  const boton = $('#probar');
  const info = $('#probar-info');
  boton.disabled = true;
  info.textContent = 'Resolviendo 10 tableros mezclados con 4 movimientos, con cada heurística…';
  try {
    const suma = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 10; i++) {
      const { tablero: t } = mezclar(4);
      suma.a += (await resolver(t, 'MANHATTAN_ADMISIBLE')).expandidos;
      suma.b += (await resolver(t, `PBD:${piezas.join(',')}`, { maxVisitados: 3_000_000 })).expandidos;
      suma.c += (await resolver(t, 'PBD:0,1,2,3,4,5|10,11,12,13,14,15')).expandidos;
    }
    columnas($('#comparar'), {
      titulo: 'Tableros expandidos en total, 10 tableros', ejeX: '', ejeY: 'Expandidos', alto: 240, unidad: 'expandidos',
      datos: [{ x: 'Manhattan\nadmisible', y: suma.a, color: 'var(--s2)' }, { x: `Tu tabla\nde ${piezas.length} fichas`, y: suma.b, color: 'var(--s1)' }, { x: 'Dos tablas\nde 6 fichas', y: suma.c, color: 'var(--s3)' }],
    });
    info.textContent = `Tu tabla ${suma.b < suma.a ? 'le gana' : suma.b > suma.a ? 'pierde contra' : 'empata con'}${suma.b < suma.a ? ' a' : ''} Manhattan admisible: ${num(suma.b)} expandidos frente a ${num(suma.a)}. Con dos tablas de 6 a la vez son ${num(suma.c)}.`;
  } catch (e) { info.textContent = e.message; } finally { boton.disabled = false; }
});

/* ---------- Tablas del programa ---------- */
columnas($('#reales'), {
  titulo: 'Tabla de las fichas pares, la del programa Java',
  sub: '32 432 400 entradas. La de las impares sale igual.',
  ejeX: 'Distancia', ejeY: 'Entradas', unidad: 'entradas', alto: 280,
  datos: [1, 24, 768, 22928, 616353, 10605633, 21129307, 57386].map((y, x) => ({ x, y })),
});

elegir(piezas);
