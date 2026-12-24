import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;

/**
 * Comprueba heuristicas, indices de Lehmer y valores de las PBD contra la hoja
 * "Comprobacion de las dos tablas" del enunciado (5 tableros).
 */
class HojaComprobacionTest {

    /** Tabla 1: componentes y heuristicas. */
    @ParameterizedTest(name = "tablero {0}")
    @CsvSource({
        // tablero, Σdf, Σdc, posFilas, posCols, ordFilas, ordCols, TOROIDAL, ADMISIBLE, PERMUTACIONES
        "12010203080510150413060009071411, 14,  4, 4, 1, 0, 6, 18, 4, 6",
        "01140203040507061108100915001213,  2, 14, 1, 4, 6, 0, 16, 4, 6",
        "02140012010307131106050410090815, 12, 20, 3, 5, 0, 0, 32, 5, 5",
        "08091311141202070015010305061004, 26, 10, 7, 3, 0, 1, 36, 7, 7",
        "03120102060705100011080409131415,  6, 16, 2, 4, 1, 0, 22, 4, 4",
    })
    void tabla1(String tablero, int sdf, int sdc, int posF, int posC, int ordF, int ordC,
                int toroidal, int admisible, int permutaciones) {
        long b = new Estado(tablero).bitboard();
        assertEquals(sdf, Heuristicas.sumaFilas(b), "Σdf");
        assertEquals(sdc, Heuristicas.sumaColumnas(b), "Σdc");
        assertEquals(posF, Heuristicas.posicionalFilas(b), "posFilas");
        assertEquals(posC, Heuristicas.posicionalColumnas(b), "posCols");
        assertEquals(ordF, Heuristicas.ordenFilas(b), "ordFilas");
        assertEquals(ordC, Heuristicas.ordenColumnas(b), "ordCols");
        assertEquals(toroidal, Heuristicas.heuristicaManhattanToroidal(b), "TOROIDAL");
        assertEquals(admisible, Heuristicas.heuristicaManhattanAdmisible(b), "ADMISIBLE");
        assertEquals(permutaciones, Heuristicas.heuristicaPermutaciones(b), "PERMUTACIONES");
    }

    /** Tabla 2: indices de Lehmer y valores de las PBD. */
    @ParameterizedTest(name = "tablero {0}")
    @CsvSource({
        // tablero, idxPares, idxImpares, idxL, pares, impares, L, MAX, MAX_L, SUMA
        "12010203080510150413060009071411, 21643348, 4916308, 2325926, 5, 6, 4, 6, 6, 11",
        "01140203040507061108100915001213, 10142282,  669660, 1516200, 5, 5, 5, 5, 5, 10",
        "02140012010307131106050410090815,  3347010, 2952362, 1224260, 4, 4, 5, 4, 5,  8",
        "08091311141202070015010305061004, 29087629, 3070575,  447968, 5, 5, 4, 5, 5, 10",
        "03120102060705100011080409131415, 22039347, 4822721, 2326075, 5, 5, 5, 5, 5, 10",
    })
    void tabla2(String tablero, int idxP, int idxI, int idxL, int p, int i, int l,
                int max, int maxL, int suma) {
        HeuristicasPBD h = Tablas.pbd();
        long b = new Estado(tablero).bitboard();
        assertEquals(idxP, h.pares().calcularIndice(h.pares().normalizar(b)), "idx pares");
        assertEquals(idxI, h.impares().calcularIndice(h.impares().normalizar(b)), "idx impares");
        assertEquals(idxL, h.l().calcularIndice(h.l().normalizar(b)), "idx L");
        assertEquals(p, h.valorPares(b), "pares");
        assertEquals(i, h.valorImpares(b), "impares");
        assertEquals(l, h.valorL(b), "L");
        assertEquals(max, h.valorMaximo(b), "MAX");
        assertEquals(maxL, h.valorMaximoConL(b), "MAX_L");
        assertEquals(suma, h.valorSuma(b), "SUMA");
    }

    /** Tabla 3: digitos de Lehmer de cada patron. */
    @ParameterizedTest(name = "tablero {0}")
    @CsvSource(delimiter = ';', value = {
        "12010203080510150413060009071411; 10 0 1 9 10 6 4; 2 3 10 9 10 6 4; 9 9 7 0 8 6",
        "01140203040507061108100915001213; 4 9 8 8 8 0 2;   0 4 4 4 4 6 6;   6 4 4 7 7 0",
        "02140012010307131106050410090815; 1 7 8 8 9 0 0;   1 5 1 6 2 0 2;   5 1 4 5 7 0",
        "08091311141202070015010305061004; 13 6 4 5 4 8 7;  1 5 11 5 6 5 0;  1 12 1 4 4 8",
        "03120102060705100011080409131415; 10 2 9 1 10 6 3; 2 3 2 11 4 7 8;  9 9 7 2 1 5",
    })
    void tabla3(String tablero, String pares, String impares, String l) {
        HeuristicasPBD h = Tablas.pbd();
        long b = new Estado(tablero).bitboard();
        assertArrayEquals(digitos(pares), h.pares().digitosLehmer(b), "pares");
        assertArrayEquals(digitos(impares), h.impares().digitosLehmer(b), "impares");
        assertArrayEquals(digitos(l), h.l().digitosLehmer(b), "L");
    }

    /** Coeficientes de Lehmer de la hoja. */
    @Test
    void coeficientes() {
        assertArrayEquals(new int[] {2162160, 154440, 11880, 990, 90, 9, 1}, PBD.coeficientes(8));
        assertArrayEquals(new int[] {240240, 17160, 1320, 110, 10, 1}, PBD.coeficientes(7));
        assertEquals(32_432_400, PBD.tamannoPara(8));
        assertEquals(3_603_600, PBD.tamannoPara(7));
        assertEquals(PBD.TAMANNO, Tablas.pbd().pares().tamanno());
    }

    private static int[] digitos(String texto) {
        String[] partes = texto.trim().split("\\s+");
        int[] r = new int[partes.length];
        for (int i = 0; i < partes.length; i++) {
            r[i] = Integer.parseInt(partes[i]);
        }
        return r;
    }
}
