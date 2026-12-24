import { $ } from '../curso.js';
import { Tablero, describir } from '../tablero.js';
import { columnas } from '../graficos.js';
import { ACCIONES, META, aplicar, accionDesde, codigo, textoAccion, esMeta } from '../motor.js';
import { resolver } from '../cliente.js';

const roto = aplicar(META, accionDesde('00+'));
const enSuSitio = (t) => [...t].filter((x, i) => x === i).length;

const deshaz = new Tablero($('#deshaz'), {
  tablero: roto,
  botones: ['atras', 'reiniciar'],
  alPintar(b) {
    $('#llevas').textContent = b.historia.length;
    $('#bien').textContent = `${enSuSitio(b.t)} de 16`;
    if (b.resuelto) {
      $('#deshaz-info').innerHTML = `<strong>Resuelto en ${b.historia.length}.</strong> ${b.historia.length > 5 ? 'Se puede con 5.' : 'No existe nada más corto.'}`;
    }
  },
});
$('#solucion').addEventListener('click', async () => {
  const boton = $('#solucion');
  boton.disabled = true;
  try {
    const r = await resolver(roto, 'MANHATTAN_ADMISIBLE');
    await deshaz.poner(roto);
    $('#deshaz-info').innerHTML = `Son ${r.longitud} movimientos: ${r.solucion.map((a) => `<code>${textoAccion(a)}</code>`).join(' ')}`;
    await deshaz.reproducir(r.solucion, { velocidad: 500 });
  } catch (e) { $('#deshaz-info').textContent = e.message; } finally { boton.disabled = false; }
});

columnas($('#las32'), {
  titulo: 'Fichas en su sitio después de probar cada una de las 32 acciones',
  sub: 'Partimos de 9 bien colocadas. Ninguna acción llega a 16.',
  ejeX: 'Acción',
  ejeY: 'Fichas en su sitio',
  alto: 260,
  unidad: 'fichas en su sitio',
  datos: ACCIONES.map((a) => ({ x: `${textoAccion(a).slice(0, 2)}\n${textoAccion(a)[2]}`, y: enSuSitio(aplicar(roto, a)) })),
});

let repitiendo = false;
const repite = new Tablero($('#repite'), {
  alPulsar(i, mas) {
    if (!repitiendo) repetir(codigo(i >> 2, i & 3, mas));
    return false;
  },
});
async function repetir(a) {
  repitiendo = true;
  await repite.poner(META);
  let k = 0;
  do {
    await repite.mover(a, { velocidad: 230 });
    k++;
    $('#repite-info').innerHTML = `<strong style="font:700 2rem var(--rotulo)">${k}</strong> ${k === 1 ? 'vez' : 'veces'}`;
    await new Promise((r) => setTimeout(r, 180));
  } while (!esMeta(repite.t));
  $('#repite-info').innerHTML = `<strong style="font:700 2rem var(--rotulo)">${k} veces</strong><br>Vuelve a estar resuelto. ${describir(a)}.`;
  repitiendo = false;
}
