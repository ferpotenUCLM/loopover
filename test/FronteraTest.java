import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.NoSuchElementException;

import org.junit.jupiter.api.Test;

/** Heap min-max: mejor y peor en O(log n), desempate por orden de insercion. */
class FronteraTest {

    private final Nodo raiz = new Nodo(new Estado(EstadoTest.RESUELTO));

    private Nodo hijo(int accion, int valor) {
        Nodo n = new Nodo(raiz, accion);
        n.fijarValor(valor);
        return n;
    }

    @Test
    void extraeEnOrdenDeValorYDesempataFifo() {
        Frontera f = new Frontera(100);
        Nodo a = hijo(0, 5), b = hijo(1, 3), c = hijo(2, 5), d = hijo(3, 1);
        f.insertar(a); f.insertar(b); f.insertar(c); f.insertar(d);
        assertSame(d, f.verMejor());
        assertSame(c, f.verPeor()); // mismo valor que a, pero mas reciente
        assertSame(d, f.extraerMejor());
        assertSame(b, f.extraerMejor());
        assertSame(a, f.extraerMejor()); // a y c empatan: sale el mas antiguo
        assertSame(c, f.extraerMejor());
        assertTrue(f.vacia());
        assertThrows(NoSuchElementException.class, f::extraerMejor);
    }

    @Test
    void eliminarPeorNuncaQuitaLaRaiz() {
        Frontera f = new Frontera(100);
        raiz.fijarValor(99);
        f.insertar(raiz);
        assertNull(f.eliminarPeorHojaNoRaiz());
        Nodo a = hijo(0, 4), b = hijo(1, 7);
        f.insertar(a); f.insertar(b);
        assertSame(b, f.eliminarPeorHojaNoRaiz());
        assertSame(a, f.eliminarPeorHojaNoRaiz());
        assertNull(f.eliminarPeorHojaNoRaiz());
        assertEquals(1, f.tamano());
        assertTrue(f.contiene(raiz));
    }

    @Test
    void contieneEsPorIdentidad() {
        Frontera f = new Frontera(10);
        Nodo a = hijo(0, 1);
        Nodo gemelo = hijo(0, 1); // mismo estado, otro nodo
        f.insertar(a);
        assertTrue(f.contiene(a));
        assertFalse(f.contiene(gemelo));
        assertThrows(IllegalStateException.class, () -> f.insertar(a));
        f.extraerMejor();
        assertFalse(f.contiene(a));
    }
}
