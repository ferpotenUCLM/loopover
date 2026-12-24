import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.function.LongToIntFunction;

import it.unimi.dsi.fastutil.longs.Long2IntOpenHashMap;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/** Estrategias de busqueda, optimalidad y admisibilidad. */
class BusquedaTest {

    static final int RADIO = 4;
    /** Distancia exacta HASTA la meta de todos los estados a <= RADIO acciones. */
    static Long2IntOpenHashMap distancia;
    static List<Long> muestra;

    @BeforeAll
    static void bolaAlrededorDeLaMeta() {
        int[][] inversa = PBD.tablaMovimientosInversos();
        distancia = new Long2IntOpenHashMap();
        distancia.defaultReturnValue(-1);
        List<Long> nivel = new ArrayList<>();
        nivel.add(Busqueda.BITBOARD_META);
        distancia.put(Busqueda.BITBOARD_META, 0);
        for (int d = 1; d <= RADIO; d++) {
            List<Long> siguiente = new ArrayList<>();
            for (long t : nivel) {
                for (int[] inv : inversa) {
                    long s = 0;
                    for (int x = 0; x < 16; x++) {
                        s |= ((long) (int) ((t >>> (4 * x)) & 0xF)) << (4 * inv[x]);
                    }
                    if (distancia.get(s) < 0) {
                        distancia.put(s, d);
                        siguiente.add(s);
                    }
                }
            }
            nivel = siguiente;
        }
        // muestra determinista de estados de cada distancia
        muestra = new ArrayList<>();
        Random r = new Random(42);
        List<Long> todos = new ArrayList<>(distancia.keySet());
        java.util.Collections.sort(todos);
        java.util.Collections.shuffle(todos, r);
        int[] porDistancia = new int[RADIO + 1];
        for (long s : todos) {
            int d = distancia.get(s);
            if (d > 0 && porDistancia[d] < 6) {
                porDistancia[d]++;
                muestra.add(s);
            }
        }
    }

    @Test
    void laBolaTieneElTamanoEsperado() {
        // 1 + 32 estados a distancia 1; el resto crece casi x32 por nivel
        assertEquals(32, distancia.values().intStream().filter(d -> d == 1).count());
        assertTrue(distancia.size() > 500_000);
    }

    /** Ninguna heuristica admisible sobreestima en toda la bola de radio 4. */
    @Test
    void heuristicasAdmisiblesNoSobreestiman() {
        HeuristicasPBD pbd = Tablas.pbd();
        LongToIntFunction[] admisibles = {
            Heuristicas::heuristicaManhattanAdmisible,
            pbd::valorPares, pbd::valorImpares, pbd::valorL,
            pbd::valorMaximo, pbd::valorMaximoConL
        };
        distancia.long2IntEntrySet().forEach(e -> {
            for (LongToIntFunction h : admisibles) {
                if (h.applyAsInt(e.getLongKey()) > e.getIntValue()) {
                    throw new AssertionError("Sobreestima en " + new Estado(e.getLongKey())
                            + ": h=" + h.applyAsInt(e.getLongKey()) + " > " + e.getIntValue());
                }
            }
        });
    }

    /** Consistencia de la PBD: h(n) <= 1 + h(n') para todo sucesor n'. */
    @Test
    void pbdConsistente() {
        HeuristicasPBD pbd = Tablas.pbd();
        Random r = new Random(3);
        for (int i = 0; i < 2000; i++) {
            Estado e = EstadoTest.aleatorio(r, 30);
            int h = pbd.valorMaximoConL(e);
            for (Sucesor s : e.sucesores()) {
                assertTrue(h <= 1 + pbd.valorMaximoConL(s.estado()));
            }
        }
    }

    @Test
    void lasHeuristicasValenCeroEnLaMeta() {
        long meta = Busqueda.BITBOARD_META;
        HeuristicasPBD pbd = Tablas.pbd();
        assertEquals(0, Heuristicas.heuristicaManhattanToroidal(meta));
        assertEquals(0, Heuristicas.heuristicaManhattanAdmisible(meta));
        assertEquals(0, Heuristicas.heuristicaPermutaciones(meta));
        assertEquals(0, pbd.valorSuma(meta));
        assertEquals(0, pbd.valorMaximoConL(meta));
    }

    /** Anchura, coste uniforme, A* y SMA* encuentran el optimo exacto. */
    @Test
    void estrategiasOptimas() {
        HeuristicasPBD pbd = Tablas.pbd();
        for (long b : muestra) {
            Estado e = new Estado(b);
            int optimo = distancia.get(b);
            if (optimo <= 3) {
                comprobar(e, Busqueda.Estrategia.ANCHURA, 1000, 10_000_000, null, optimo);
                comprobar(e, Busqueda.Estrategia.COSTO_UNIFORME, 1000, 10_000_000, null, optimo);
            }
            comprobar(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000,
                    Heuristicas::heuristicaManhattanAdmisible, optimo);
            comprobar(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorMaximo, optimo);
            comprobar(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorMaximoConL, optimo);
            comprobar(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000, 300, pbd::valorMaximoConL, optimo);
            comprobar(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000, 300,
                    Heuristicas::heuristicaManhattanAdmisible, optimo);
        }
    }

    /** VORAZ y PROFUNDIDAD encuentran solucion valida, no necesariamente optima. */
    @Test
    void estrategiasNoOptimasEncuentranSolucionValida() {
        for (long b : muestra) {
            Estado e = new Estado(b);
            int optimo = distancia.get(b);
            Nodo voraz = resolver(e, Busqueda.Estrategia.VORAZ, 1000, 10_000_000,
                    Heuristicas::heuristicaManhattanToroidal);
            assertValida(e, voraz);
            assertTrue(voraz.profundidad() >= optimo);
            if (optimo <= 3) {
                Nodo prof = resolver(e, Busqueda.Estrategia.PROFUNDIDAD, optimo, 10_000_000, null);
                assertValida(e, prof);
                assertEquals(optimo, prof.profundidad());
            }
        }
    }

    @Test
    void profundidadInsuficienteNoEncuentraSolucion() {
        long b = muestra.stream().filter(x -> distancia.get(x) == 3).findFirst().orElseThrow();
        Busqueda busq = new Busqueda(new Estado(b), Busqueda.Estrategia.PROFUNDIDAD, 2);
        assertNull(busq.buscar());
        assertTrue(busq.profundidadAlcanzada());
    }

    @Test
    void limiteDeVisitados() {
        Estado e = new Estado("12010203080510150413060009071411");
        Busqueda busq = new Busqueda(e, Busqueda.Estrategia.ANCHURA, 1000, 10_000_000, null, 5000);
        assertNull(busq.buscar());
        assertTrue(busq.limiteVisitadosAlcanzado());
    }

    /** SMA* con muy poca memoria no revienta: o encuentra el optimo o avisa. */
    @Test
    void smaConPocaMemoria() {
        HeuristicasPBD pbd = Tablas.pbd();
        Estado e = new Estado("12000102030506070409101108131415");
        Busqueda a = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorMaximoConL);
        Nodo optimo = a.buscar();
        assertNotNull(optimo);
        for (int capacidad : new int[] {1000, 5000}) {
            Busqueda sma = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000,
                    capacidad, pbd::valorMaximo);
            Nodo n = sma.buscar();
            assertValida(e, n);
            assertEquals(optimo.profundidad(), n.profundidad());
            assertTrue(sma.maxNodosEnArbol() <= capacidad);
        }
        // Con un arbol en el que no cabe ni una expansion completa por nivel
        Busqueda minima = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000, 2, pbd::valorMaximo);
        Nodo n = minima.buscar();
        if (n != null) {
            assertValida(e, n);
        } else {
            assertTrue(minima.arbolLleno());
        }
    }

    @Test
    void techoDeReexpansiones() {
        Estado e = new Estado("12000102030506070409101108131415");
        Busqueda sma = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000, 100,
                Heuristicas::heuristicaManhattanAdmisible, 0, 1.0, 5);
        Nodo n = sma.buscar();
        assertNull(n);
        assertTrue(sma.limiteReexpansionesAlcanzado());
    }

    @Test
    void sumaNoAdmisibleNoMejoraAlOptimo() {
        HeuristicasPBD pbd = Tablas.pbd();
        Estado e = new Estado("12000102030506070409101108131415");
        Nodo optimo = resolver(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorMaximo);
        Nodo suma = resolver(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorSuma);
        assertValida(e, suma);
        assertTrue(suma.profundidad() >= optimo.profundidad());
    }

    @Test
    void weightedAEstrellaAcotaElCoste() {
        HeuristicasPBD pbd = Tablas.pbd();
        Estado e = new Estado("12000102030506070409101108131415");
        Nodo optimo = resolver(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000, pbd::valorMaximoConL);
        Busqueda w = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 10_000_000,
                pbd::valorMaximoConL, 0, 2.0, 0);
        Nodo n = w.buscar();
        assertValida(e, n);
        assertTrue(n.profundidad() <= 2 * optimo.profundidad());
    }

    @Test
    void estadoYaResuelto() {
        Nodo n = resolver(new Estado(EstadoTest.RESUELTO), Busqueda.Estrategia.A_ESTRELLA_ACOTADA,
                10, 10, null);
        assertTrue(n.esRaiz());
        assertEquals("", n.caminoComoTexto());
    }

    @Test
    void parametrosInvalidos() {
        Estado e = new Estado(EstadoTest.RESUELTO);
        assertThrows(IllegalArgumentException.class, () -> new Busqueda(null, Busqueda.Estrategia.ANCHURA, 1));
        assertThrows(IllegalArgumentException.class, () -> new Busqueda(e, null, 1));
        assertThrows(IllegalArgumentException.class, () -> new Busqueda(e, Busqueda.Estrategia.ANCHURA, -1));
        assertThrows(IllegalArgumentException.class, () -> new Busqueda(e, Busqueda.Estrategia.ANCHURA, 1, 0));
        assertThrows(IllegalArgumentException.class,
                () -> new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA, 1, 10, null, 0, 0.5, 0));
    }

    // -------------------------------------------------------------------------

    private static void comprobar(Estado e, Busqueda.Estrategia estrategia, int profundidad,
                                  int capacidad, LongToIntFunction h, int optimo) {
        Nodo n = resolver(e, estrategia, profundidad, capacidad, h);
        assertValida(e, n);
        assertEquals(optimo, n.profundidad(), estrategia + " en " + e);
    }

    private static Nodo resolver(Estado e, Busqueda.Estrategia estrategia, int profundidad,
                                 int capacidad, LongToIntFunction h) {
        Busqueda busq = new Busqueda(e, estrategia, profundidad, capacidad, h);
        Nodo n = busq.buscar();
        assertNotNull(n, estrategia + " no encontro solucion para " + e);
        return n;
    }

    /** Reaplica el camino desde el estado inicial y comprueba que llega a la meta. */
    static void assertValida(Estado inicial, Nodo solucion) {
        assertNotNull(solucion);
        Estado actual = inicial;
        for (Nodo n : solucion.camino()) {
            if (n.esRaiz()) {
                assertEquals(inicial, n.estado());
                continue;
            }
            actual = actual.aplicar(n.accion());
            assertEquals(actual, n.estado());
        }
        assertTrue(actual.esResuelto());
        assertFalse(solucion.caminoComoTexto().isEmpty() && !solucion.esRaiz());
    }
}
