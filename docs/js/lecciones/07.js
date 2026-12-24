import { $, $$ } from '../curso.js';
import { Tablero, fichita } from '../tablero.js';
import { ciclos, intercambios } from '../motor.js';

let modo = 'cambiar';
let primera = null;

const tablero = new Tablero($('#tablero'), {
  botones: ['reiniciar'],
  alPulsar(i) {
    if (modo === 'mover') return true;
    if (primera === null) {
      primera = i;
      tablero.elegir(tablero.t[i]);
      $('#instruccion').innerHTML = `Has elegido la ${fichita(tablero.t[i], 'mini')}. Toca otra para cambiarlas.`;
    } else {
      const t = Uint8Array.from(tablero.t);
      [t[i], t[primera]] = [t[primera], t[i]];
      primera = null;
      tablero.elegir(null);
      tablero.poner(t, { inicio: false });
      instruir();
    }
    return false;
  },
  alPintar(b) {
    const n = intercambios(b.t);
    const par = n % 2 === 0;
    $('#cuantos').textContent = n;
    $('#paridad').textContent = par ? 'par' : 'impar';
    const v = $('#veredicto');
    v.className = par ? 'estado-ok' : 'estado-mal';
    v.innerHTML = n === 0 ? '<strong>✓ Resuelto.</strong>' : par ? '<strong>✓ Tiene solución.</strong>' : '<strong>✗ Imposible.</strong> Ningún movimiento legal lo resuelve.';
    const c = ciclos(b.t);
    $('#cadenas').innerHTML = c.length
      ? c.map((x) => `<ol class="cola" style="margin-bottom:.4rem">${x.map((f, k) => `<li>${k ? '→ ' : ''}${fichita(f, 'mini')}</li>`).join('')}<li>${x.length} fichas, ${x.length - 1} ${x.length === 2 ? 'intercambio' : 'intercambios'}</li></ol>`).join('')
      : '<p>Ninguna: cada ficha está en su sitio.</p>';
  },
});

function instruir() {
  $('#instruccion').textContent = modo === 'mover' ? 'Toca una casilla para moverla, como siempre.' : 'Toca dos fichas para cambiarlas de sitio.';
}
$$('[name="modo"]').forEach((r) => r.addEventListener('change', () => {
  modo = r.value;
  primera = null;
  tablero.elegir(null);
  instruir();
}));
instruir();
