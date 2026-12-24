/*
 * Loopover de 2x2: las mismas reglas (fila y luego columna) con solo 12
 * tableros alcanzables. Cabe entero en pantalla, asi que se ve el grafo.
 * Con dos casillas por linea, girar a un lado o al otro es lo mismo: hay 4 acciones.
 */
export const META_MINI = '0123';
export const ACCIONES_MINI = ['00', '01', '10', '11'];

export function aplicarMini(estado, accion) {
  const [fila, columna] = [...accion].map(Number);
  const r = [];
  for (let i = 0; i < 4; i++) {
    let f = i >> 1;
    let c = i & 1;
    if (f === fila) c ^= 1;
    if (c === columna) f ^= 1;
    r[f * 2 + c] = estado[i];
  }
  return r.join('');
}

/** Todos los tableros, con su distancia HASTA la meta. */
export const DISTANCIA_MINI = (() => {
  const estados = new Set([META_MINI]);
  for (const e of estados) for (const a of ACCIONES_MINI) estados.add(aplicarMini(e, a));
  const d = new Map([[META_MINI, 0]]);
  for (let nivel = 0; d.size < estados.size; nivel++) {
    for (const e of estados) {
      if (!d.has(e) && ACCIONES_MINI.some((a) => d.get(aplicarMini(e, a)) === nivel)) d.set(e, nivel + 1);
    }
  }
  return d;
})();

export const nodoMini = (e, extra = '') =>
  `<span class="nodo-mini" ${extra}>${[...e].map((x) => `<b class="f${x >> 1}">${x}</b>`).join('')}</span>`;

const NS = 'http://www.w3.org/2000/svg';
const crear = (n, a) => {
  const e = document.createElementNS(NS, n);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
  return e;
};

const W = 640;
const H = 400;
const X = [585, 420, 235, 60]; // segun la distancia a la meta

export class MapaMini {
  constructor(caja, { alPulsar } = {}) {
    this.pos = new Map();
    for (let d = 0; d < 4; d++) {
      const grupo = [...DISTANCIA_MINI].filter(([, x]) => x === d).map(([e]) => e).sort();
      grupo.forEach((e, i) => this.pos.set(e, [X[d], 34 + ((H - 34) / grupo.length) * (i + 0.5)]));
    }
    this.svg = crear('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Mapa con los 12 tableros y sus movimientos', style: 'width:100%;height:auto;display:block' });
    this.svg.innerHTML = `<defs>${['g', 'v'].map((k) => `<marker id="punta-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="${k === 'g' ? 'var(--linea-fuerte)' : 'var(--accion)'}"/></marker>`).join('')}</defs>`;
    ['a 3 pasos', 'a 2 pasos', 'a 1 paso', 'meta'].forEach((t, i) => {
      const x = crear('text', { x: X[3 - i], y: 16, 'text-anchor': 'middle', 'font-size': 15, fill: 'var(--tinta-2)', 'font-family': 'var(--texto)' });
      x.textContent = t;
      this.svg.append(x);
    });
    this.aristas = [];
    for (const e of this.pos.keys()) {
      for (const a of ACCIONES_MINI) {
        const destino = aplicarMini(e, a);
        const l = crear('path', { d: this.curva(e, destino), fill: 'none' });
        this.svg.append(l);
        this.aristas.push({ e, a, destino, l });
      }
    }
    this.nodos = new Map();
    for (const [e, [x, y]] of this.pos) {
      const g = crear('g', { transform: `translate(${x - 21},${y - 21})` });
      g.append(crear('rect', { class: 'halo', x: -5, y: -5, width: 52, height: 52, rx: 12, 'stroke-width': 4 }));
      g.append(crear('rect', { width: 42, height: 42, rx: 8, fill: 'var(--bandeja)' }));
      [...e].forEach((n, i) => {
        const [cx, cy] = [3 + (i & 1) * 18.5, 3 + (i >> 1) * 18.5];
        g.append(crear('rect', { x: cx, y: cy, width: 17.5, height: 17.5, rx: 4, fill: `var(--t${n >> 1})` }));
        const t = crear('text', { x: cx + 8.75, y: cy + 13.4, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--tinta-ficha)', 'font-family': 'var(--rotulo)' });
        t.textContent = n;
        g.append(t);
      });
      if (alPulsar) {
        g.style.cursor = 'pointer';
        g.setAttribute('tabindex', 0);
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `Tablero ${[...e].join(' ')}`);
        g.addEventListener('click', () => alPulsar(e));
        g.addEventListener('keydown', (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); alPulsar(e); } });
      }
      this.svg.append(g);
      this.nodos.set(e, g);
    }
    caja.append(this.svg);
    this.marcar({});
  }

  /** Flecha curva: ida y vuelta entre dos nodos no se pisan. */
  curva(a, b) {
    const [x1, y1] = this.pos.get(a);
    const [x2, y2] = this.pos.get(b);
    const [dx, dy] = [x2 - x1, y2 - y1];
    const l = Math.hypot(dx, dy);
    const combado = Math.abs(dx) < 5 ? 0.34 : 0.1;
    const [mx, my] = [(x1 + x2) / 2 - dy * combado, (y1 + y2) / 2 + dx * combado];
    const corta = (px, py, qx, qy, r) => { const m = Math.hypot(qx - px, qy - py); return [px + ((qx - px) / m) * r, py + ((qy - py) / m) * r]; };
    const [sx, sy] = corta(x1, y1, mx, my, 28);
    const [ex, ey] = corta(x2, y2, mx, my, 32);
    return l ? `M${sx},${sy}Q${mx},${my} ${ex},${ey}` : '';
  }

  /** actual: estado; frontera y expandidos: Set; camino: [[estado, accion]...] */
  marcar({ actual, frontera = new Set(), expandidos = new Set(), camino = [] }) {
    const enCamino = new Set(camino.map(([e, a]) => e + a));
    for (const { e, a, l } of this.aristas) {
      const viva = enCamino.has(e + a) || (!camino.length && e === actual);
      l.setAttribute('stroke', viva ? 'var(--accion)' : 'var(--linea-fuerte)');
      l.setAttribute('stroke-width', viva ? 2.6 : 1);
      l.setAttribute('opacity', viva ? 1 : 0.45);
      l.setAttribute('marker-end', `url(#punta-${viva ? 'v' : 'g'})`);
    }
    for (const [e, g] of this.nodos) {
      const halo = g.firstChild;
      const [relleno, borde, raya] = e === actual ? ['var(--accion)', 'var(--accion)', '']
        : frontera.has(e) ? ['var(--hoja)', 'var(--columna)', '6 4']
          : expandidos.has(e) ? ['var(--fila-suave)', 'var(--fila)', ''] : ['var(--hoja)', 'var(--hoja)', ''];
      halo.setAttribute('fill', relleno);
      halo.setAttribute('stroke', borde);
      halo.setAttribute('stroke-dasharray', raya);
    }
  }
}
