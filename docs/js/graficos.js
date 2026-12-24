/* Graficos SVG sin dependencias: columnas y lineas, con pista flotante y tabla. */
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, texto) => {
  const e = document.createElementNS(NS, n);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
};
const num = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 }).replace(/\./g, '\u202f');
const corto = (n) => {
  if (n >= 1e9) return `${num(n / 1e9)} mil M`;
  if (n >= 1e6) return `${num(n / 1e6)} M`;
  if (n >= 1e4) return `${num(n / 1e3)} mil`;
  return num(n);
};

let pista;
export function mostrarPista(html, x, y) {
  if (!pista) { pista = document.createElement('div'); pista.id = 'pista-flotante'; document.body.append(pista); }
  pista.hidden = false;
  pista.innerHTML = html;
  const r = pista.getBoundingClientRect();
  pista.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - r.width - 8))}px`;
  pista.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
}
export const quitarPista = () => { if (pista) pista.hidden = true; };
addEventListener('scroll', quitarPista, { passive: true });

function escala(max, log) {
  if (log) {
    const techo = Math.max(1, Math.ceil(Math.log10(Math.max(max, 1)) - 1e-9));
    const cada = techo > 6 ? 2 : 1;
    const marcas = [];
    for (let e = 0; e <= techo; e += cada) marcas.push(10 ** e);
    return { y: (v) => Math.log10(Math.max(v, 1)) / techo, marcas };
  }
  const bruto = Math.max(max, 1) / 4;
  const p = 10 ** Math.floor(Math.log10(bruto));
  const paso = Math.max(1, [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= bruto));
  const techo = paso * Math.ceil(Math.max(max, 1) / paso - 1e-9);
  const marcas = [];
  for (let v = 0; v <= techo + 1e-9; v += paso) marcas.push(v);
  return { y: (v) => v / techo, marcas };
}

function marco(caja, o, max) {
  caja.classList.add('grafico');
  caja.innerHTML = `<p class="titulo">${o.titulo}</p>${o.sub ? `<p class="sub">${o.sub}</p>` : ''}`;
  const W = Math.max(300, Math.min(caja.clientWidth || 640, 1000));
  const H = o.alto || 300;
  const m = { s: 26, d: o.margenD || 16, i: 62, b: 48 };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${o.titulo}. Los datos están en la tabla de debajo.` });
  const esc = escala(max, o.log);
  const Y = (v) => H - m.b - esc.y(v) * (H - m.s - m.b);
  for (const v of esc.marcas) {
    svg.append(el('line', { x1: m.i, x2: W - m.d, y1: Y(v), y2: Y(v), stroke: v === esc.marcas[0] ? 'var(--linea-fuerte)' : 'var(--rejilla)' }));
    svg.append(el('text', { x: m.i - 8, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 12 }, corto(v)));
  }
  svg.append(el('text', { x: (m.i + W - m.d) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 13 }, o.ejeX || ''));
  if (o.ejeY) svg.append(el('text', { x: 0, y: 12, 'font-size': 13 }, o.ejeY + (o.log ? ' (cada línea, ×' + (esc.marcas[1] / esc.marcas[0]) + ')' : '')));
  return { svg, W, H, m, Y };
}

function tablaDe(caja, cabeceras, filas) {
  const d = document.createElement('details');
  d.innerHTML = `<summary>Ver los datos en una tabla</summary><div class="desplaza"><table><thead><tr>${cabeceras.map((c, i) => `<th class="${i ? 'n' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((v, i) => `<td class="${i ? 'n' : ''}">${v ?? '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  caja.append(d);
}

/** Vuelve a dibujar al cambiar el ancho de la caja. */
function redibujar(caja, f) {
  caja.dibujar = f;
  f();
  if (caja.vigilada) return;
  caja.vigilada = true;
  let ancho = caja.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(caja.clientWidth - ancho) < 8) return;
    ancho = caja.clientWidth;
    caja.dibujar();
  }).observe(caja);
}

/**
 * Columnas. o: { titulo, sub, ejeX, ejeY, log, unidad, datos: [{x, y, color?, nota?}] }
 */
export function columnas(caja, o) {
  redibujar(caja, () => {
    const max = Math.max(...o.datos.map((d) => d.y), 1);
    const { svg, W, H, m, Y } = marco(caja, o, max);
    const hueco = (W - m.i - m.d) / o.datos.length;
    const an = Math.min(24 * (o.datos.length < 5 ? 1.6 : 1), hueco - 2);
    o.datos.forEach((d, k) => {
      const cx = m.i + hueco * (k + 0.5);
      const y = d.y > 0 ? Math.min(Y(d.y), H - m.b - 2) : H - m.b;
      const alto = H - m.b - y;
      const r = Math.min(4, alto, an / 2);
      const g = el('g');
      if (d.y > 0) g.append(el('path', { d: `M${cx - an / 2},${H - m.b}v${-(alto - r)}q0,${-r} ${r},${-r}h${an - 2 * r}q${r},0 ${r},${r}v${alto - r}z`, fill: d.color || 'var(--s1)' }));
      if (hueco > 34) g.append(el('text', { x: cx, y: y - 7, 'text-anchor': 'middle', 'font-size': 12, class: 'valor' }, d.texto ?? corto(d.y)));
      const partes = String(d.x).split('\n');
      partes.forEach((p, i) => g.append(el('text', { x: cx, y: H - m.b + 17 + i * 14, 'text-anchor': 'middle', 'font-size': 12 }, p)));
      const zona = el('rect', { x: cx - hueco / 2, y: m.s, width: hueco, height: H - m.s - m.b, fill: 'transparent' });
      const ver = (e) => mostrarPista(`<strong>${partes.join(' ')}</strong><br>${num(d.y)} ${o.unidad || ''}${d.nota ? `<br>${d.nota}` : ''}`, e.clientX, e.clientY);
      zona.addEventListener('pointermove', ver);
      zona.addEventListener('pointerleave', quitarPista);
      g.append(zona);
      svg.append(g);
    });
    caja.append(svg);
    tablaDe(caja, [o.ejeX || '', o.ejeY || 'Valor'], o.datos.map((d) => [String(d.x).replace('\n', ' '), num(d.y)]));
  });
}

/**
 * Lineas. o: { titulo, sub, ejeX, ejeY, log, series: [{nombre, color, puntos: [[x, y, nota?]]}] }
 */
export function lineas(caja, o) {
  redibujar(caja, () => {
    const xs = [...new Set(o.series.flatMap((s) => s.puntos.map((p) => p[0])))].sort((a, b) => a - b);
    const max = Math.max(...o.series.flatMap((s) => s.puntos.map((p) => p[1])), 1);
    const { svg, W, H, m, Y } = marco(caja, o, max);
    const pasoX = (W - m.i - m.d - 24) / Math.max(1, xs.length - 1);
    const X = (x) => m.i + 12 + (o.categorias ? xs.indexOf(x) * pasoX : ((x - xs[0]) / Math.max(1, xs.at(-1) - xs[0])) * (W - m.i - m.d - 24));
    xs.forEach((x) => svg.append(el('text', { x: X(x), y: H - m.b + 18, 'text-anchor': 'middle', 'font-size': 12 }, corto(x))));
    const cruz = el('line', { y1: m.s, y2: H - m.b, stroke: 'var(--linea-fuerte)', visibility: 'hidden' });
    svg.append(cruz);
    for (const s of o.series) {
      if (!s.puntos.length) continue;
      svg.append(el('path', { d: s.puntos.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])},${Y(p[1])}`).join(''), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      s.puntos.forEach((p) => svg.append(el('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4.5, fill: s.color, stroke: 'var(--hoja)', 'stroke-width': 2 })));
    }
    const zona = el('rect', { x: m.i, y: m.s, width: W - m.i - m.d, height: H - m.s - m.b, fill: 'transparent' });
    zona.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const x = xs.reduce((a, b) => (Math.abs(X(b) - px) < Math.abs(X(a) - px) ? b : a));
      cruz.setAttribute('x1', X(x)); cruz.setAttribute('x2', X(x)); cruz.setAttribute('visibility', 'visible');
      const filas = o.series.map((s) => [s, s.puntos.find((p) => p[0] === x)]).filter(([, p]) => p).sort((a, b) => b[1][1] - a[1][1]);
      mostrarPista(`<strong>${o.ejeX}: ${num(x)}</strong>${filas.map(([s, p]) => `<br><span style="color:${s.color}">●</span> ${s.nombre}: ${num(p[1])}${p[2] ? ` (${p[2]})` : ''}`).join('')}`, e.clientX, e.clientY);
    });
    zona.addEventListener('pointerleave', () => { quitarPista(); cruz.setAttribute('visibility', 'hidden'); });
    svg.append(zona);
    if (o.series.length > 1) {
      const ul = document.createElement('ul');
      ul.className = 'leyenda';
      ul.innerHTML = o.series.map((s) => `<li><i style="background:${s.color}"></i>${s.nombre}</li>`).join('');
      caja.append(ul);
    }
    caja.append(svg);
    tablaDe(caja, [o.ejeX, ...o.series.map((s) => s.nombre)], xs.map((x) => [num(x), ...o.series.map((s) => { const p = s.puntos.find((q) => q[0] === x); return p ? num(p[1]) + (p[2] ? ` (${p[2]})` : '') : null; })]));
  });
}
