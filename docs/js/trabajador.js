/* Web Worker: busquedas y generacion de tablas sin congelar la pagina. */
import { HEURISTICAS, META, PBD, aTexto, buscar, buscarAcotada, deshacer } from './motor.js';

const tablas = new Map();
function tabla(piezas, avisar) {
  const clave = piezas.join(',');
  if (!tablas.has(clave)) tablas.set(clave, new PBD(piezas).generar(avisar));
  return tablas.get(clave);
}

/** 'MANHATTAN', 'PBD:0,1,2,3' o 'PBD:0,1,2,3|8,9,10' (maximo de varias tablas). */
function heuristica(nombre, avisar) {
  if (!nombre?.startsWith('PBD:')) return HEURISTICAS[nombre || 'CERO'];
  const varias = nombre.slice(4).split('|').map((p) => tabla(p.split(',').map(Number), avisar));
  return (t) => {
    let m = 0;
    for (const p of varias) m = Math.max(m, p.valor(t));
    return m;
  };
}

/** Todos los tableros a 4 movimientos o menos, agrupados por distancia real. */
let niveles = null;
function censo(h) {
  const t0 = performance.now();
  if (!niveles) {
    const vistos = new Set([String.fromCharCode(...META)]);
    niveles = [[META]];
    for (let d = 1; d <= 4; d++) {
      const nuevos = [];
      for (const t of niveles[d - 1]) {
        for (let a = 0; a < 32; a++) {
          const u = deshacer(t, a);
          const k = String.fromCharCode(...u);
          if (!vistos.has(k)) { vistos.add(k); nuevos.push(u); }
        }
      }
      niveles.push(nuevos);
    }
  }
  let ejemplo = null;
  const matriz = niveles.map((lista, d) => {
    const cuenta = [];
    for (const t of lista) {
      const v = h(t);
      cuenta[v] = (cuenta[v] || 0) + 1;
      if (v > d && !ejemplo) ejemplo = { tablero: aTexto(t), d, h: v };
    }
    return Array.from(cuenta, (x) => x || 0);
  });
  return { matriz, ejemplo, ms: performance.now() - t0 };
}

const TAREAS = {
  pbd({ piezas }, avisar) {
    const t0 = performance.now();
    const p = tabla(piezas, avisar);
    return { niveles: p.niveles, tamanno: p.tamanno, datos: p.datos, ms: performance.now() - t0 };
  },
  censo: (d, avisar) => censo(heuristica(d.heuristica, avisar)),
  buscar(d, avisar) {
    const o = { ...d.opciones, h: heuristica(d.heuristica, avisar), alProgresar: avisar };
    return o.capacidad ? buscarAcotada(d.tablero, o) : buscar(d.tablero, o);
  },
};

onmessage = ({ data: { id, tipo, ...d } }) => {
  try {
    postMessage({ id, resultado: TAREAS[tipo](d, (progreso) => postMessage({ id, progreso })) });
  } catch (e) {
    postMessage({ id, error: e instanceof RangeError ? 'El navegador se ha quedado sin memoria.' : e.message });
  }
};
