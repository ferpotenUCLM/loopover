/*
 * Tablero jugable: dibuja las 16 fichas, anima cada accion en sus dos pasos
 * (primero la fila, despues la columna) y recoge clics, arrastres y teclado.
 */
import { META, N, codigo, partes, textoAccion, aplicar, girarFila, girarColumna, esMeta } from './motor.js';

const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
export const dos = (n) => String(n).padStart(2, '0');

/** HTML de una ficha suelta, con el color de su fila meta. */
export const fichita = (n, clase = '') => `<span class="fichita f${n >> 2} ${clase}">${dos(n)}</span>`;

export function describir(a) {
  const { fila, columna, mas } = partes(a);
  return `<b>${textoAccion(a)}</b>: <span class="txt-fila">fila ${fila}</span> a la ${mas ? 'derecha' : 'izquierda'} y luego <span class="txt-columna">columna ${columna}</span> hacia ${mas ? 'abajo' : 'arriba'}`;
}

export class Tablero {
  /**
   * opciones: tablero, peque, quieto, mandos (true), botones ('atras', 'reiniciar'),
   *           lectura (true), velocidad (ms por paso), alMover({accion, antes, despues, tablero})
   */
  constructor(caja, opciones = {}) {
    this.o = { mandos: true, lectura: true, velocidad: 190, botones: [], ...opciones };
    this.t = Uint8Array.from(this.o.tablero || META);
    this.inicio = Uint8Array.from(this.t);
    this.historia = [];
    this.mas = true;
    this.tapadas = new Set();
    this.cola = Promise.resolve();
    this.pendientes = 0;
    this.montar(caja);
    this.pintar();
  }

  montar(caja) {
    caja.classList.add('juego');
    caja.innerHTML = `
      <div class="tb ${this.o.peque ? 'peque' : ''} ${this.o.quieto ? 'quieto' : ''}">
        <div class="bandeja"><div class="campo">
          <div class="guia fila"></div><div class="guia columna"></div>
          <div class="casillas" role="group" aria-label="Tablero de 4 por 4"></div>
        </div></div>
        <span class="flecha fila" aria-hidden="true"></span><span class="flecha columna" aria-hidden="true"></span>
      </div>
      ${this.o.lectura ? '<p class="lectura-mov" aria-live="polite"></p>' : ''}
      ${this.o.mandos && !this.o.quieto ? `<div class="mandos">
        <div class="selector" role="radiogroup" aria-label="Sentido del movimiento">
          <label><input type="radio" value="+" checked><span>+ derecha y abajo</span></label>
          <label><input type="radio" value="-"><span>− izquierda y arriba</span></label>
        </div></div>` : ''}
      ${this.o.botones.length ? `<div class="mandos">
        ${this.o.botones.includes('atras') ? '<button class="boton" data-b="atras">Volver atrás</button>' : ''}
        ${this.o.botones.includes('reiniciar') ? '<button class="boton" data-b="reiniciar">Empezar de nuevo</button>' : ''}
      </div>` : ''}`;
    this.caja = caja;
    this.tb = caja.querySelector('.tb');
    this.campo = caja.querySelector('.campo');
    this.lectura = caja.querySelector('.lectura-mov');
    this.fichas = [];
    for (let n = 0; n < N; n++) {
      const d = document.createElement('div');
      d.className = 'ficha';
      d.innerHTML = `<span class="f${n >> 2}"><em style="font-style:normal">${dos(n)}</em><i aria-hidden="true">${[0, 1, 2, 3].map((c) => `<b class="${c === (n & 3) ? 'si' : ''}"></b>`).join('')}</i></span>`;
      this.campo.insertBefore(d, this.campo.firstChild);
      this.fichas[n] = d;
    }
    const grupo = `s${Math.random().toString(36).slice(2)}`;
    caja.querySelectorAll('.selector input').forEach((r) => {
      r.name = grupo;
      r.addEventListener('change', () => { this.mas = r.value === '+'; });
    });
    caja.querySelector('[data-b="atras"]')?.addEventListener('click', () => this.volverAtras());
    caja.querySelector('[data-b="reiniciar"]')?.addEventListener('click', () => this.poner(this.inicio));
    this.montarCasillas();
  }

  montarCasillas() {
    const zona = this.caja.querySelector('.casillas');
    this.botones = [];
    for (let i = 0; i < N; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = i === 0 ? 0 : -1;
      b.addEventListener('pointerenter', () => this.guiar(i, this.mas));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) this.guiar(i, this.mas); });
      zona.append(b);
      this.botones.push(b);
    }
    zona.addEventListener('pointerleave', () => { if (!this.arrastre) this.guiar(null); });
    zona.addEventListener('focusout', () => this.guiar(null));
    zona.addEventListener('pointerdown', (e) => {
      const i = this.botones.indexOf(e.target);
      if (i < 0 || e.button > 0) return;
      this.arrastre = { i, x: e.clientX, y: e.clientY, mas: this.mas };
      zona.setPointerCapture(e.pointerId);
      this.guiar(i, this.mas);
    });
    zona.addEventListener('pointermove', (e) => {
      const p = this.arrastre;
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      p.mas = Math.abs(d) < 18 ? this.mas : d > 0;
      this.guiar(p.i, p.mas);
    });
    zona.addEventListener('pointerup', () => {
      const p = this.arrastre;
      this.arrastre = null;
      if (p) this.pulsar(p.i, p.mas);
      if (!matchMedia('(hover: hover)').matches) this.guiar(null);
    });
    zona.addEventListener('pointercancel', () => { this.arrastre = null; this.guiar(null); });
    zona.addEventListener('keydown', (e) => {
      const i = this.botones.indexOf(document.activeElement);
      if (i < 0) return;
      const salto = { ArrowRight: [0, 1], ArrowLeft: [0, 3], ArrowDown: [1, 0], ArrowUp: [3, 0] }[e.key];
      if (salto) {
        const j = (((i >> 2) + salto[0]) & 3) * 4 + (((i & 3) + salto[1]) & 3);
        this.botones[i].tabIndex = -1;
        this.botones[j].tabIndex = 0;
        this.botones[j].focus();
        this.guiar(j, this.mas);
      } else if (e.key === '+' || e.key === '-') this.pulsar(i, e.key === '+');
      else if (e.key === 'Enter' || e.key === ' ') this.pulsar(i, this.mas);
      else return;
      e.preventDefault();
    });
  }

  /** Ilumina la fila y la columna que moveria la casilla i. */
  guiar(i, mas) {
    this.tb.classList.toggle('ve', i !== null);
    if (i === null) return;
    const f = i >> 2;
    const c = i & 3;
    const [gf, gc] = this.campo.querySelectorAll('.guia');
    gf.style.top = `${f * 25}%`;
    gc.style.left = `${c * 25}%`;
    const [ff, fc] = this.tb.querySelectorAll('.flecha');
    const paso = `calc((100% - 3.4rem) / 4 * ${f} + 1.7rem + (100% - 3.4rem) / 8 - .75rem)`;
    const pasoC = `calc((100% - 3.4rem) / 4 * ${c} + 1.7rem + (100% - 3.4rem) / 8 - .75rem)`;
    ff.textContent = mas ? '▶' : '◀';
    ff.style.cssText = `top:${paso};${mas ? 'right:.05rem' : 'left:.05rem'}`;
    fc.textContent = mas ? '▼' : '▲';
    fc.style.cssText = `left:${pasoC};${mas ? 'bottom:.05rem' : 'top:.05rem'}`;
  }

  pulsar(i, mas) {
    if (this.bloqueado) return;
    if (this.o.alPulsar && this.o.alPulsar(i, mas) === false) return;
    this.mover(codigo(i >> 2, i & 3, mas));
  }

  /** Encola una accion; la promesa acaba cuando termina la animacion. */
  mover(a, { velocidad = this.o.velocidad, anotar = true, alReves = false } = {}) {
    this.pendientes++;
    this.cola = this.cola.then(async () => {
      const { fila, columna, mas } = partes(a);
      const antes = this.t;
      const medio = alReves ? girarColumna(antes, columna, mas) : girarFila(antes, fila, mas);
      const pasos = alReves ? ['solo-columna', 'solo-fila'] : ['solo-fila', 'solo-columna'];
      if (this.lectura) this.lectura.innerHTML = alReves ? '<strong>Al revés:</strong> primero la columna y luego la fila' : describir(a);
      const v = this.pendientes > 2 ? 60 : velocidad;
      this.tb.classList.add(pasos[0]);
      await this.deslizar(antes, medio, v);
      this.tb.classList.replace(pasos[0], pasos[1]);
      const despues = alReves ? girarFila(medio, fila, mas) : girarColumna(medio, columna, mas);
      await this.deslizar(medio, despues, v);
      this.tb.classList.remove(pasos[1]);
      this.t = despues;
      if (anotar) this.historia.push(a);
      this.pendientes--;
      this.pintar();
      this.o.alMover?.({ accion: a, antes, despues, tablero: this });
    });
    return this.cola;
  }

  async deslizar(antes, despues, ms) {
    if (sinMovimiento.matches || ms <= 0 || document.hidden) return;
    const donde = new Uint8Array(N);
    despues.forEach((x, i) => { donde[x] = i; });
    const animaciones = [];
    const fantasmas = [];
    const opciones = { duration: ms, easing: 'cubic-bezier(.3,.1,.25,1)', fill: 'forwards' };
    const a = (f, c) => `translate(${c * 100}%, ${f * 100}%)`;
    antes.forEach((x, i) => {
      const j = donde[x];
      if (i === j) return;
      const [f, c, g, d] = [i >> 2, i & 3, j >> 2, j & 3];
      const el = this.fichas[x];
      let [f0, c0] = [f, c];
      if (Math.abs(g - f) > 1 || Math.abs(d - c) > 1) {
        // Da la vuelta: sale por un borde (copia) y entra por el contrario.
        const df = Math.sign(f - g) * (Math.abs(g - f) > 1);
        const dc = Math.sign(c - d) * (Math.abs(d - c) > 1);
        const copia = el.cloneNode(true);
        this.campo.insertBefore(copia, this.campo.firstChild);
        fantasmas.push(copia);
        animaciones.push(copia.animate([{ transform: a(f, c) }, { transform: a(f + df, c + dc) }], opciones));
        f0 = g - df;
        c0 = d - dc;
      }
      animaciones.push(el.animate([{ transform: a(f0, c0) }, { transform: a(g, d) }], opciones));
    });
    await Promise.race([
      Promise.all(animaciones.map((x) => x.finished.catch(() => {}))),
      new Promise((r) => setTimeout(r, ms + 250)),
    ]);
    despues.forEach((x, i) => { this.fichas[x].style.transform = a(i >> 2, i & 3); });
    animaciones.forEach((x) => x.cancel());
    fantasmas.forEach((x) => x.remove());
  }

  pintar() {
    this.t.forEach((x, i) => {
      const d = this.fichas[x];
      d.style.transform = `translate(${(i & 3) * 100}%, ${(i >> 2) * 100}%)`;
      const tapada = this.tapadas.has(x);
      d.classList.toggle('tapada', tapada);
      d.classList.toggle('en-casa', !tapada && x === i);
      d.querySelector('em').textContent = tapada ? '?' : dos(x);
      this.botones[i].setAttribute('aria-label', `Fila ${i >> 2}, columna ${i & 3}, ficha ${tapada ? 'tapada' : dos(x)}`);
    });
    this.o.alPintar?.(this);
  }

  poner(t, { inicio = true } = {}) {
    this.repro = null; // un tablero nuevo corta la reproduccion en marcha
    this.cola = this.cola.then(() => {
      this.t = Uint8Array.from(t);
      if (inicio) this.inicio = Uint8Array.from(t);
      this.historia = [];
      if (this.lectura) this.lectura.innerHTML = '';
      this.pintar();
      this.o.alPoner?.(this);
    });
    return this.cola;
  }

  /** Volver atras NO es una accion del juego: es rehacer la historia sin la ultima. */
  volverAtras() {
    this.cola = this.cola.then(() => {
      if (!this.historia.length) return;
      this.historia.pop();
      this.t = this.historia.reduce((t, a) => aplicar(t, a), this.inicio);
      if (this.lectura) this.lectura.textContent = 'Has borrado el último movimiento. Eso el programa no puede hacerlo: tendría que seguir moviendo.';
      this.pintar();
      this.o.alPoner?.(this);
    });
  }

  tapar(fichas) { this.tapadas = new Set(fichas); this.pintar(); }
  elegir(ficha) { this.fichas.forEach((d, n) => d.classList.toggle('elegida', n === ficha)); }
  get resuelto() { return esMeta(this.t); }

  async reproducir(acciones, { velocidad = 420, pausa = 350 } = {}) {
    const yo = {};
    this.repro = yo;
    this.bloqueado = true;
    try {
      for (const a of acciones) {
        if (this.repro !== yo) return;
        await this.mover(a, { velocidad });
        await new Promise((r) => setTimeout(r, pausa));
      }
    } finally { if (!this.repro || this.repro === yo) this.bloqueado = false; }
  }
}
