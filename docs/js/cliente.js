/* Habla con trabajador.js mediante promesas. cancelar() lo mata y crea otro. */
let obrero = null;
let siguiente = 0;
const espera = new Map();

function crear() {
  obrero = new Worker(new URL('./trabajador.js', import.meta.url), { type: 'module' });
  obrero.onmessage = ({ data }) => {
    const p = espera.get(data.id);
    if (!p) return;
    if (data.progreso) { p.alProgresar?.(data.progreso); return; }
    espera.delete(data.id);
    if (data.error) p.mal(new Error(data.error)); else p.bien(data.resultado);
  };
  obrero.onerror = (e) => {
    for (const p of espera.values()) p.mal(new Error(e.message || 'No se ha podido arrancar el cálculo.'));
    espera.clear();
  };
}

function pedir(mensaje, alProgresar) {
  if (!obrero) crear();
  return new Promise((bien, mal) => {
    const id = ++siguiente;
    espera.set(id, { bien, mal, alProgresar });
    obrero.postMessage({ id, ...mensaje });
  });
}

/** heuristica: nombre o 'PBD:0,1,2,3'. opciones: las de buscar / buscarAcotada. */
export const resolver = (tablero, heuristica, opciones = {}, alProgresar) =>
  pedir({ tipo: 'buscar', tablero: Uint8Array.from(tablero), heuristica, opciones }, alProgresar);
export const generarTabla = (piezas, alProgresar) => pedir({ tipo: 'pbd', piezas }, alProgresar);

export function cancelar() {
  obrero?.terminate();
  obrero = null;
  for (const p of espera.values()) p.mal(new Error('cancelado'));
  espera.clear();
}
/** Distancia real frente a heuristica en todos los tableros a 4 pasos o menos. */
export const censo = (heuristica) => pedir({ tipo: 'censo', heuristica });
