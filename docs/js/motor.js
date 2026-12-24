/*
 * Motor del Loopover engranado 4x4 en JavaScript.
 *
 * Reproduce las clases Java del proyecto (Estado, Heuristicas, PBD y Busqueda):
 * mismas acciones, mismo orden de sucesores y mismo desempate. Con los mismos
 * parametros expande exactamente los mismos nodos que el programa Java
 * (se comprueba en pruebas.html).
 *
 * Un tablero es un array de 16 fichas: t[casilla] = ficha. Dentro de la busqueda
 * se guarda como dos enteros de 32 bits (lo = casillas 0-7, hi = casillas 8-15),
 * que juntos son el bitboard de 64 bits del programa.
 */

export const LADO = 4;
export const N = 16;
export const META = Uint8Array.from({ length: N }, (_, i) => i);
const META_LO = 0x76543210 | 0;
const META_HI = 0xfedcba98 | 0;

/* ---------- Acciones ---------- */

/** Codigo de 5 bits: bits 0-1 fila, bits 2-3 columna, bit 4 signo (1 = '+'). */
export const codigo = (fila, columna, mas) => fila | (columna << 2) | (mas ? 16 : 0);
export const partes = (a) => ({ fila: a & 3, columna: (a >> 2) & 3, mas: (a & 16) !== 0 });

/** Las 32 acciones en el orden de Estado.ACCIONES: primero '+', despues '-'. */
export const ACCIONES = [];
for (const mas of [true, false]) {
  for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) ACCIONES.push(codigo(f, c, mas));
}

export const textoAccion = (a) => {
  const { fila, columna, mas } = partes(a);
  return `${fila}${columna}${mas ? '+' : '-'}`;
};

export function accionDesde(texto) {
  const m = /^([0-3])([0-3])([+-])$/.exec(texto.trim().replace('−', '-'));
  if (!m) throw new Error(`Acción no válida: «${texto}». Se escribe fila, columna y signo, por ejemplo 02+.`);
  return codigo(+m[1], +m[2], m[3] === '+');
}

/** DESTINO[a][i]: a que casilla va lo que hay en la casilla i al aplicar a. */
export const DESTINO = [];
/** DESTINO_INV[a][i]: lo mismo, pero deshaciendo la accion a. */
export const DESTINO_INV = [];
for (let a = 0; a < 32; a++) {
  const { fila, columna, mas } = partes(a);
  const paso = mas ? 1 : 3;
  const ida = new Uint8Array(N);
  const vuelta = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    let f = i >> 2;
    let c = i & 3;
    if (f === fila) c = (c + paso) & 3;
    if (c === columna) f = (f + paso) & 3;
    ida[i] = f * 4 + c;
    vuelta[f * 4 + c] = i;
  }
  DESTINO[a] = ida;
  DESTINO_INV[a] = vuelta;
}

const mover = (t, destino) => {
  const r = new Uint8Array(N);
  for (let i = 0; i < N; i++) r[destino[i]] = t[i];
  return r;
};
export const aplicar = (t, a) => mover(t, DESTINO[a]);
export const deshacer = (t, a) => mover(t, DESTINO_INV[a]);

/** Solo el paso 1 (la fila) o solo el paso 2 (la columna): para las animaciones. */
export function girarFila(t, fila, mas) {
  const r = Uint8Array.from(t);
  for (let c = 0; c < 4; c++) r[fila * 4 + ((c + (mas ? 1 : 3)) & 3)] = t[fila * 4 + c];
  return r;
}
export function girarColumna(t, columna, mas) {
  const r = Uint8Array.from(t);
  for (let f = 0; f < 4; f++) r[((f + (mas ? 1 : 3)) & 3) * 4 + columna] = t[f * 4 + columna];
  return r;
}

/* ---------- Texto, bits y comprobaciones ---------- */

export const aTexto = (t) => Array.from(t, (x) => String(x).padStart(2, '0')).join('');

export function desdeTexto(s) {
  s = s.replace(/\s+/g, '');
  if (!/^\d*$/.test(s)) throw new Error('El tablero solo puede llevar cifras.');
  if (s.length !== 32) throw new Error(`Hacen falta 32 cifras (dos por casilla) y hay ${s.length}.`);
  const t = new Uint8Array(N);
  const vistas = new Set();
  for (let i = 0; i < N; i++) {
    const ficha = +s.slice(2 * i, 2 * i + 2);
    if (ficha > 15) throw new Error(`La ficha ${ficha} no existe: van de 00 a 15.`);
    if (vistas.has(ficha)) throw new Error(`La ficha ${String(ficha).padStart(2, '0')} está repetida.`);
    vistas.add(ficha);
    t[i] = ficha;
  }
  return t;
}

export const esMeta = (t) => t.every((x, i) => x === i);
export const iguales = (a, b) => a.every((x, i) => x === b[i]);
export const aBitboard = (t) => t.reduce((b, x, i) => b | (BigInt(x) << BigInt(4 * i)), 0n);

/** Descomposicion en ciclos: [[0,3,1],[5,6],...] (sin los puntos fijos). */
export function ciclos(t) {
  const visto = new Uint8Array(N);
  const salida = [];
  for (let i = 0; i < N; i++) {
    if (visto[i] || t[i] === i) continue;
    const ciclo = [];
    for (let j = i; !visto[j]; j = t[j]) { visto[j] = 1; ciclo.push(j); }
    salida.push(ciclo);
  }
  return salida;
}
export const intercambios = (t) => ciclos(t).reduce((s, c) => s + c.length - 1, 0);
/** Tiene solucion si y solo si la permutacion es par (las 32 acciones generan A16). */
export const tieneSolucion = (t) => intercambios(t) % 2 === 0;

/** Generador pseudoaleatorio con semilla (mulberry32): experimentos repetibles. */
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mezcla HACIA ATRAS desde la meta: deshace n acciones al azar. La solucion mide
 * n movimientos como mucho (aplicar esas acciones en orden inverso).
 */
export function mezclar(n, rnd = Math.random) {
  let t = META;
  const camino = [];
  while (camino.length < n) {
    const a = Math.floor(rnd() * 32);
    t = deshacer(t, a);
    camino.unshift(a);
  }
  return { tablero: Uint8Array.from(t), solucion: camino };
}

/* ---------- Heuristicas ---------- */

const ANILLO = [0, 1, 2, 1]; // distancia en un anillo de 4, segun la resta mod 4
const DF = new Uint8Array(256);
const DC = new Uint8Array(256);
for (let i = 0; i < N; i++) {
  for (let x = 0; x < N; x++) {
    DF[(i << 4) | x] = ANILLO[((i >> 2) - (x >> 2)) & 3];
    DC[(i << 4) | x] = ANILLO[((i & 3) - (x & 3)) & 3];
  }
}
export const distanciaFila = (casilla, ficha) => DF[(casilla << 4) | ficha];
export const distanciaColumna = (casilla, ficha) => DC[(casilla << 4) | ficha];

export function sumas(t) {
  let df = 0;
  let dc = 0;
  for (let i = 0; i < N; i++) {
    const k = (i << 4) | t[i];
    df += DF[k];
    dc += DC[k];
  }
  return { df, dc };
}
const unos = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };

export function ordenFilas(t) {
  let total = 0;
  for (let f = 0; f < 4; f++) {
    let giros = 0;
    for (let c = 0; c < 4; c++) {
      const x = t[f * 4 + c];
      if (x >> 2 === f) giros |= 1 << (((x & 3) - c) & 3);
    }
    total += Math.max(0, unos(giros) - 1);
  }
  return total;
}
export function ordenColumnas(t) {
  let total = 0;
  for (let c = 0; c < 4; c++) {
    let giros = 0;
    for (let f = 0; f < 4; f++) {
      const x = t[f * 4 + c];
      if ((x & 3) === c) giros |= 1 << (((x >> 2) - f) & 3);
    }
    total += Math.max(0, unos(giros) - 1);
  }
  return total;
}

export const HEURISTICAS = {
  CERO: () => 0,
  MANHATTAN: (t) => { const { df, dc } = sumas(t); return df + dc; },
  MANHATTAN_ADMISIBLE: (t) => { const { df, dc } = sumas(t); return Math.max((df + 3) >> 2, (dc + 3) >> 2); },
  PERMUTACIONES: (t) => Math.max(HEURISTICAS.MANHATTAN_ADMISIBLE(t), ordenFilas(t), ordenColumnas(t)),
};

/* ---------- Pattern databases ---------- */

export const PIEZAS_L = [0, 1, 2, 3, 4, 8, 12];

export class PBD {
  constructor(piezas) {
    this.piezas = Array.from(new Set(piezas)).sort((a, b) => a - b);
    this.k = this.piezas.length;
    if (this.k < 2 || this.k > 8) throw new Error('El patrón necesita entre 2 y 8 fichas.');
    this.fija = this.piezas[0];
    // coef[i] = P(14 - i, k - 2 - i)
    this.coefs = [];
    for (let i = 0; i < this.k - 1; i++) {
      let c = 1;
      for (let m = 0; m < this.k - 2 - i; m++) c *= 14 - i - m;
      this.coefs.push(c);
    }
    this.tamanno = this.coefs[0] * 15;
    this.datos = null;
    this.niveles = [];
  }

  /** Indice de Lehmer de las casillas pos (pos[0] = casilla de la pieza fija). */
  codificar(pos) {
    let ocupadas = 1 << this.fija;
    let indice = 0;
    for (let i = 1; i < this.k; i++) {
      const casilla = pos[i];
      indice += (casilla - unos(ocupadas & ((1 << casilla) - 1))) * this.coefs[i - 1];
      ocupadas |= 1 << casilla;
    }
    return indice;
  }

  decodificar(indice, pos) {
    let ocupadas = 1 << this.fija;
    pos[0] = this.fija;
    for (let i = 1; i < this.k; i++) {
      const digito = (indice / this.coefs[i - 1]) | 0;
      indice -= digito * this.coefs[i - 1];
      let libres = ~ocupadas & 0xffff;
      for (let d = 0; d < digito; d++) libres &= libres - 1;
      const casilla = 31 - Math.clz32(libres & -libres);
      pos[i] = casilla;
      ocupadas |= 1 << casilla;
    }
  }

  /** Busqueda en anchura hacia atras desde la meta, nivel a nivel. */
  generar(alAvanzar = () => {}) {
    const { k, fija, tamanno } = this;
    const datos = new Uint8Array(tamanno).fill(255);
    const inversas = ACCIONES.map((a) => DESTINO_INV[a]);
    const traslado = [];
    for (let c = 0; c < N; c++) {
      const df = (fija >> 2) - (c >> 2);
      const dc = (fija & 3) - (c & 3);
      traslado[c] = Uint8Array.from({ length: N }, (_, x) => ((((x >> 2) + df) & 3) << 2) | (((x & 3) + dc) & 3));
    }
    const pos = new Uint8Array(k);
    const mov = new Uint8Array(k);
    datos[this.codificar(this.piezas)] = 0;
    this.niveles = [1];
    let hechos = 1;
    for (let nivel = 0; nivel < 254; nivel++) {
      let nuevos = 0;
      for (let indice = 0; indice < tamanno; indice++) {
        if (datos[indice] !== nivel) continue;
        this.decodificar(indice, pos);
        for (let a = 0; a < 32; a++) {
          const inv = inversas[a];
          const tras = traslado[inv[fija]];
          for (let i = 0; i < k; i++) mov[i] = tras[inv[pos[i]]];
          const vecino = this.codificar(mov);
          if (datos[vecino] === 255) { datos[vecino] = nivel + 1; nuevos++; }
        }
      }
      if (nuevos === 0) break;
      hechos += nuevos;
      this.niveles.push(nuevos);
      alAvanzar({ nivel: nivel + 1, nuevos, hechos, total: tamanno });
    }
    this.datos = datos;
    return this;
  }

  /** Casillas de las piezas tras trasladar el tablero para fijar la menor. */
  normalizar(t) {
    const donde = new Uint8Array(N);
    for (let i = 0; i < N; i++) donde[t[i]] = i;
    const c0 = donde[this.fija];
    const df = (this.fija >> 2) - (c0 >> 2);
    const dc = (this.fija & 3) - (c0 & 3);
    return this.piezas.map((p) => ((((donde[p] >> 2) + df) & 3) << 2) | (((donde[p] & 3) + dc) & 3));
  }

  indice(t) { return this.codificar(this.normalizar(t)); }
  valor(t) { return this.datos[this.indice(t)]; }
}

/* ---------- Busqueda ---------- */

/** Cola por cubos: mismo orden que el heap min-max de Java (valor, llegada). */
class Frontera {
  constructor() { this.cubos = []; this.cabeza = []; this.tam = 0; this.min = 0; this.max = -1; }
  insertar(valor, x) {
    while (this.cubos.length <= valor) { this.cubos.push(null); this.cabeza.push(0); }
    (this.cubos[valor] ||= []).push(x);
    if (this.tam === 0 || valor < this.min) this.min = valor;
    if (valor > this.max) this.max = valor;
    this.tam++;
  }
  extraerMejor() {
    while (!this.cubos[this.min] || this.cabeza[this.min] >= this.cubos[this.min].length) this.min++;
    const v = this.min;
    const x = this.cubos[v][this.cabeza[v]++];
    if (this.cabeza[v] === this.cubos[v].length) { this.cubos[v] = null; this.cabeza[v] = 0; }
    this.tam--;
    return x;
  }
}

/** Tabla hash (lo, hi) -> nodo con el mejor g conocido de ese tablero. */
class Visitados {
  constructor(nodos) { this.nodos = nodos; this.cap = 1 << 16; this.tabla = new Int32Array(this.cap).fill(-1); this.tam = 0; }
  static mezcla(lo, hi) {
    let h = Math.imul(lo, 0x9e3779b1) ^ Math.imul(hi, 0x85ebca77);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13;
    return h >>> 0;
  }
  hueco(lo, hi) {
    const { lo: L, hi: H } = this.nodos;
    let i = Visitados.mezcla(lo, hi) & (this.cap - 1);
    while (this.tabla[i] !== -1 && (L[this.tabla[i]] !== lo || H[this.tabla[i]] !== hi)) i = (i + 1) & (this.cap - 1);
    return i;
  }
  poner(i, nodo) {
    if (this.tabla[i] === -1) this.tam++;
    this.tabla[i] = nodo;
    if (this.tam * 3 > this.cap * 2) this.crecer();
  }
  crecer() {
    const vieja = this.tabla;
    this.cap *= 2;
    this.tabla = new Int32Array(this.cap).fill(-1);
    for (const n of vieja) if (n !== -1) this.tabla[this.hueco(this.nodos.lo[n], this.nodos.hi[n])] = n;
  }
}

class Nodos {
  constructor() {
    this.cap = 1 << 15; this.n = 0;
    this.lo = new Int32Array(this.cap); this.hi = new Int32Array(this.cap);
    this.padre = new Int32Array(this.cap); this.g = new Uint8Array(this.cap); this.accion = new Int8Array(this.cap);
  }
  nuevo(lo, hi, padre, g, accion) {
    if (this.n === this.cap) {
      this.cap *= 2;
      for (const c of ['lo', 'hi', 'padre', 'g', 'accion']) {
        const v = new this[c].constructor(this.cap); v.set(this[c]); this[c] = v;
      }
    }
    const i = this.n++;
    this.lo[i] = lo; this.hi[i] = hi; this.padre[i] = padre; this.g[i] = g; this.accion[i] = accion;
    return i;
  }
}

const empaquetar = (t, d) => (t[d] | (t[d + 1] << 4) | (t[d + 2] << 8) | (t[d + 3] << 12)
  | (t[d + 4] << 16) | (t[d + 5] << 20) | (t[d + 6] << 24) | (t[d + 7] << 28)) | 0;

export const ESTRATEGIAS = ['ANCHURA', 'PROFUNDIDAD', 'COSTO_UNIFORME', 'VORAZ', 'A_ESTRELLA'];

/**
 * Busqueda en grafo (Busqueda.buscarGrafo). Devuelve estadisticas y la solucion.
 * opciones: estrategia, h (funcion tablero -> entero), peso, maxVisitados,
 *           profundidadMaxima, alExpandir(info), alProgresar(info)
 */
export function buscar(inicial, o = {}) {
  const estrategia = o.estrategia || 'A_ESTRELLA';
  const h = o.h || HEURISTICAS.CERO;
  const peso = o.peso || 1;
  const pMax = o.profundidadMaxima ?? 60;
  const limite = o.maxVisitados || 0;
  const testAlGenerar = estrategia === 'ANCHURA' || estrategia === 'PROFUNDIDAD' || estrategia === 'VORAZ';
  const t0 = performance.now();
  const nodos = new Nodos();
  const vis = new Visitados(nodos);
  const frontera = new Frontera();
  const valor = (g, t) => {
    switch (estrategia) {
      case 'ANCHURA': return g;
      case 'PROFUNDIDAD': return pMax - g; // mismo orden que -profundidad, sin negativos
      case 'COSTO_UNIFORME': return g;
      case 'VORAZ': return h(t);
      default: return Math.round(g + peso * h(t));
    }
  };
  let expandidos = 0;
  let maxFrontera = 0;
  const fin = (motivo, nodo, extra) => {
    let solucion = null;
    if (nodo !== undefined) {
      solucion = extra === undefined ? [] : [extra];
      for (let n = nodo; nodos.padre[n] !== -1; n = nodos.padre[n]) solucion.unshift(nodos.accion[n]);
    }
    return { motivo, solucion, longitud: solucion ? solucion.length : null, expandidos,
      visitados: vis.tam, maxFrontera, ms: performance.now() - t0 };
  };

  const t = Uint8Array.from(inicial);
  const s = new Uint8Array(N);
  let raiz = nodos.nuevo(empaquetar(t, 0), empaquetar(t, 8), -1, 0, -1);
  if (esMeta(t)) return fin('meta', raiz);
  vis.poner(vis.hueco(nodos.lo[raiz], nodos.hi[raiz]), raiz);
  frontera.insertar(valor(0, t), raiz);
  let corte = false;

  while (frontera.tam > 0) {
    const n = frontera.extraerMejor();
    const lo = nodos.lo[n];
    const hi = nodos.hi[n];
    const g = nodos.g[n];
    if (g > nodos.g[vis.tabla[vis.hueco(lo, hi)]]) continue; // entrada obsoleta
    if (!testAlGenerar && lo === META_LO && hi === META_HI) return fin('meta', n);
    if (g >= pMax) { corte = true; continue; }
    expandidos++;
    if (o.alProgresar && (expandidos & 4095) === 0) o.alProgresar({ expandidos, visitados: vis.tam });
    for (let i = 0; i < 8; i++) { t[i] = (lo >>> (4 * i)) & 15; t[i + 8] = (hi >>> (4 * i)) & 15; }
    if (o.alExpandir) o.alExpandir({ orden: expandidos, tablero: Uint8Array.from(t), g, id: n, padre: nodos.padre[n], accion: nodos.accion[n], frontera: frontera.tam });
    for (const a of ACCIONES) {
      const destino = DESTINO[a];
      for (let i = 0; i < N; i++) s[destino[i]] = t[i];
      const slo = empaquetar(s, 0);
      const shi = empaquetar(s, 8);
      if (testAlGenerar) {
        if (slo === META_LO && shi === META_HI) return fin('meta', n, a);
        if (g + 1 >= pMax) { corte = true; continue; }
      }
      const hueco = vis.hueco(slo, shi);
      const previo = vis.tabla[hueco];
      if (previo !== -1 && nodos.g[previo] <= g + 1) continue;
      const hijo = nodos.nuevo(slo, shi, n, g + 1, a);
      vis.poner(hueco, hijo);
      if (limite > 0 && vis.tam >= limite) return fin('limite');
      frontera.insertar(valor(g + 1, s), hijo);
    }
    if (frontera.tam > maxFrontera) maxFrontera = frontera.tam;
  }
  return fin(corte ? 'profundidad' : 'agotada');
}

/* ---------- SMA*: A* con el arbol limitado ---------- */

const INFINITO = 255;

class FronteraDoble {
  constructor() { this.cubos = Array.from({ length: INFINITO + 1 }, () => []); this.tam = 0; this.min = INFINITO; this.max = 0; }
  insertar(n) {
    n.enFrontera = true;
    this.cubos[n.valor].push(n);
    this.tam++;
    this.min = Math.min(this.min, n.valor);
    this.max = Math.max(this.max, n.valor);
  }
  extraerMejor() {
    while (!this.cubos[this.min].length) this.min++;
    const n = this.cubos[this.min].shift();
    n.enFrontera = false;
    this.tam--;
    return n;
  }
  extraerPeorNoRaiz() {
    while (this.max > 0 && !this.cubos[this.max].length) this.max--;
    for (let v = this.max; v >= 0; v--) {
      for (let i = this.cubos[v].length - 1; i >= 0; i--) {
        const n = this.cubos[v][i];
        if (!n.padre) continue;
        this.cubos[v].splice(i, 1); n.enFrontera = false; this.tam--; return n;
      }
    }
    return null;
  }
}

/** Busqueda.buscarAcotada: el arbol nunca pasa de `capacidad` nodos. */
export function buscarAcotada(inicial, o = {}) {
  const h = o.h || HEURISTICAS.CERO;
  const capacidad = o.capacidad;
  const pMax = o.profundidadMaxima ?? 60;
  const maxReexp = o.maxReexpansiones || 0;
  const t0 = performance.now();
  const tabla = new Map();
  const frontera = new FronteraDoble();
  let enArbol = 1; let maxArbol = 1; let expandidos = 0; let reexpansiones = 0; let podas = 0;
  let enExpansion = null;
  const clave = (t) => String.fromCharCode(...t);
  const crear = (tablero, padre, accion) => {
    const g = padre ? padre.g + 1 : 0;
    return { tablero, k: clave(tablero), padre, accion, g, valor: Math.min(INFINITO - 1, g + h(tablero)), vivos: 0, podados: 0, minimo: INFINITO, expandido: false, enFrontera: false };
  };
  const fin = (motivo, n) => {
    let solucion = null;
    if (n) { solucion = []; for (let x = n; x.padre; x = x.padre) solucion.unshift(x.accion); }
    return { motivo, solucion, longitud: solucion ? solucion.length : null, expandidos, visitados: tabla.size, reexpansiones, podas, maxArbol, ms: performance.now() - t0 };
  };
  const olvidar = (n) => { if (tabla.get(n.k) === n.g) tabla.delete(n.k); };
  const retirar = (n) => {
    if (!n.padre) return;
    enArbol--;
    n.padre.vivos--;
    if (n.padre.vivos === 0 && n.padre !== enExpansion) sinHijos(n.padre);
  };
  const sinHijos = (n) => {
    if (n.podados) {
      if (!n.enFrontera) { n.valor = Math.max(n.valor, n.minimo); frontera.insertar(n); }
    } else retirar(n);
  };
  const hacerSitio = () => {
    const hoja = frontera.extraerPeorNoRaiz();
    if (!hoja) return false;
    enArbol--; podas++;
    olvidar(hoja);
    const p = hoja.padre;
    p.minimo = Math.min(p.minimo, hoja.valor);
    p.podados |= 1 << hoja.accion;
    p.vivos--;
    if (p.vivos === 0 && p !== enExpansion) sinHijos(p);
    return true;
  };

  const raiz = crear(Uint8Array.from(inicial), null, -1);
  if (esMeta(raiz.tablero)) return fin('meta', raiz);
  tabla.set(raiz.k, 0);
  frontera.insertar(raiz);
  while (frontera.tam > 0) {
    const n = frontera.extraerMejor();
    if (n.valor === INFINITO) return fin('profundidad');
    if (n.g > (tabla.get(n.k) ?? Infinity)) { retirar(n); continue; }
    if (esMeta(n.tablero)) return fin('meta', n);
    let pendientes = -1;
    if (!n.expandido) { n.expandido = true; expandidos++; } else {
      pendientes = n.podados; n.podados = 0; n.minimo = INFINITO; reexpansiones++;
      if (maxReexp && reexpansiones > maxReexp) return fin('reexpansiones');
    }
    if (o.alProgresar && (expandidos & 511) === 0) o.alProgresar({ expandidos, visitados: tabla.size });
    enExpansion = n;
    for (const a of ACCIONES) {
      if ((pendientes & (1 << a)) === 0) continue;
      const hijo = crear(aplicar(n.tablero, a), n, a);
      if (hijo.g >= (tabla.get(hijo.k) ?? Infinity)) continue;
      tabla.set(hijo.k, hijo.g);
      if (hijo.valor < n.valor) hijo.valor = n.valor; // pathmax
      if (!esMeta(hijo.tablero) && hijo.g >= pMax) hijo.valor = INFINITO;
      let cabe = true;
      while (enArbol >= capacidad) if (!hacerSitio()) { cabe = false; break; }
      if (!cabe) {
        olvidar(hijo);
        n.minimo = Math.min(n.minimo, hijo.valor);
        n.podados |= 1 << a;
        continue;
      }
      enArbol++;
      if (enArbol > maxArbol) maxArbol = enArbol;
      n.vivos++;
      frontera.insertar(hijo);
    }
    enExpansion = null;
    if (n.vivos === 0) {
      if (n.podados && enArbol >= capacidad && frontera.tam === 0) return fin('memoria');
      sinHijos(n);
    }
  }
  return fin('memoria');
}
