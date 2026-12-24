import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import org.junit.jupiter.api.Test;

/** Modelo del Loopover engranado: representacion, acciones y propiedades. */
class EstadoTest {

    static final String RESUELTO = "00010203040506070809101112131415";

    @Test
    void representacionIdaYVuelta() {
        Estado e = new Estado(RESUELTO);
        assertTrue(e.esResuelto());
        assertEquals(RESUELTO, e.toString());
        assertEquals(0xFEDCBA9876543210L, e.bitboard());
        assertEquals(Busqueda.BITBOARD_META, e.bitboard());
        String otro = "12010203080510150413060009071411";
        assertEquals(otro, new Estado(otro).toString());
    }

    @Test
    void estadosInvalidos() {
        assertThrows(IllegalArgumentException.class, () -> new Estado("0001"));
        assertThrows(IllegalArgumentException.class, () -> new Estado((String) null));
        assertThrows(IllegalArgumentException.class, () -> new Estado("00010203040506070809101112131416"));
        assertThrows(IllegalArgumentException.class, () -> new Estado("00000203040506070809101112131415"));
        assertThrows(IllegalArgumentException.class, () -> new Estado("0001020304050607080910111213141a"));
    }

    @Test
    void accionesTexto() {
        for (int accion : Estado.ACCIONES) {
            assertEquals(accion, Estado.accionDesde(Estado.accionComoTexto(accion)));
        }
        assertThrows(IllegalArgumentException.class, () -> Estado.accionDesde("41+"));
        assertThrows(IllegalArgumentException.class, () -> Estado.accionDesde("14+"));
        assertThrows(IllegalArgumentException.class, () -> Estado.accionDesde("11*"));
        assertThrows(IllegalArgumentException.class, () -> Estado.accionDesde("11"));
    }

    /** '02+': la fila 0 gira a la derecha y despues la columna 2 baja. */
    @Test
    void ejemploAccionAcoplada() {
        Estado e = new Estado(RESUELTO).aplicar(Estado.accionDesde("02+"));
        // fila 0 a la derecha: 03 00 01 02 ; despues columna 2 abajo: (14, 01, 06, 10)
        assertEquals("03001402040501070809061112131015", e.toString());
        Estado f = new Estado(RESUELTO).aplicar(Estado.accionDesde("21-"));
        // fila 2 a la izquierda: 09 10 11 08 ; despues columna 1 sube: (05, 10, 13, 01)
        assertEquals(5, f.ficha(0, 1));
        assertEquals(10, f.ficha(1, 1));
        assertEquals(13, f.ficha(2, 1));
        assertEquals(1, f.ficha(3, 1));
        assertEquals(9, f.ficha(2, 0));
        assertEquals(8, f.ficha(2, 3));
    }

    @Test
    void treintaYDosSucesoresDistintos() {
        Estado e = new Estado(RESUELTO);
        List<Sucesor> sucesores = e.sucesores();
        assertEquals(32, sucesores.size());
        Set<Estado> distintos = new HashSet<>();
        for (Sucesor s : sucesores) {
            assertEquals(1.0f, s.costo());
            assertNotEquals(e, s.estado());
            distintos.add(s.estado());
        }
        assertEquals(32, distintos.size());
    }

    /** Cada accion combina dos 4-ciclos: es una permutacion par. */
    @Test
    void todasLasAccionesSonPares() {
        Random r = new Random(7);
        for (int prueba = 0; prueba < 50; prueba++) {
            Estado e = aleatorio(r, 20);
            for (int accion : Estado.ACCIONES) {
                assertEquals(paridad(e), paridad(e.aplicar(accion)));
            }
        }
    }

    /** La tabla de movimientos inversos que usa la generacion de PBD deshace aplicar. */
    @Test
    void movimientoInversoDeshaceLaAccion() {
        int[][] inversa = PBD.tablaMovimientosInversos();
        Random r = new Random(11);
        for (int prueba = 0; prueba < 50; prueba++) {
            Estado e = aleatorio(r, 15);
            for (int a = 0; a < Estado.NUM_ACCIONES; a++) {
                Estado tras = e.aplicar(Estado.ACCIONES[a]);
                int[] fichas = new int[16];
                for (int x = 0; x < 16; x++) {
                    fichas[inversa[a][x]] = tras.ficha(x);
                }
                assertEquals(e, new Estado(fichas));
            }
        }
    }

    /** La inversa de una accion no es ninguna de las 32: el grafo es dirigido. */
    @Test
    void lasAccionesNoSonInvolutivasNiTienenInversaDirecta() {
        Estado e = new Estado("12010203080510150413060009071411");
        for (int a : Estado.ACCIONES) {
            Estado tras = e.aplicar(a);
            boolean vuelve = false;
            for (int b : Estado.ACCIONES) {
                if (tras.aplicar(b).equals(e)) {
                    vuelve = true;
                }
            }
            assertFalse(vuelve, Estado.accionComoTexto(a));
        }
    }

    static Estado aleatorio(Random r, int pasos) {
        Estado e = new Estado(RESUELTO);
        for (int i = 0; i < pasos; i++) {
            e = e.aplicar(Estado.ACCIONES[r.nextInt(Estado.NUM_ACCIONES)]);
        }
        return e;
    }

    static int paridad(Estado e) {
        int inversiones = 0;
        for (int i = 0; i < 16; i++) {
            for (int j = i + 1; j < 16; j++) {
                if (e.ficha(i) > e.ficha(j)) {
                    inversiones++;
                }
            }
        }
        return inversiones & 1;
    }
}
