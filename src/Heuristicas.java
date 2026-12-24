/**
 * Heuristicas basadas en la geometria toroidal del tablero 4x4.
 *
 * Todas trabajan sobre el bitboard (long), que es lo que maneja la busqueda;
 * las versiones que reciben un Estado solo delegan.
 *
 * Componentes (para cada ficha, su casilla actual (f, c) y su casilla meta
 * (fm, cm) = (ficha / 4, ficha % 4)):
 *
 *   distancia toroidal en una dimension: d(a, b) = min(|a - b|, 4 - |a - b|)
 *   sumaFilas    = suma de d(f, fm)   (cuanto tiene que moverse en vertical)
 *   sumaColumnas = suma de d(c, cm)   (cuanto tiene que moverse en horizontal)
 *
 * Por que max(ceil(sumaFilas/4), ceil(sumaColumnas/4)) es admisible: cada
 * accion acoplada gira UNA fila (mueve 4 fichas una columna) y UNA columna
 * (mueve 4 fichas una fila). Asi que una accion reduce sumaColumnas como mucho
 * en 4 y sumaFilas como mucho en 4: hacen falta al menos ceil(suma/4) acciones
 * para cada una de las dos sumas.
 *
 * La suma de distancias (MANHATTAN toroidal) NO es admisible en este puzzle:
 * una accion mueve 8 fichas (7 distintas como minimo), no una.
 */
public final class Heuristicas {

    private static final int LADO = Estado.LADO;
    private static final int NUM_CASILLAS = Estado.NUM_CASILLAS;

    private Heuristicas() {}

    /** Ficha de la casilla i del bitboard: su nibble (4 bits). */
    private static int ficha(long tablero, int casilla) {
        return (int) ((tablero >>> (4 * casilla)) & 0xF);
    }

    // -------------------------------------------------------------------------
    // Versiones sobre Estado (delegan)
    // -------------------------------------------------------------------------

    public static int heuristicaManhattanToroidal(Estado estado) {
        return heuristicaManhattanToroidal(estado.bitboard());
    }

    public static int heuristicaManhattanAdmisible(Estado estado) {
        return heuristicaManhattanAdmisible(estado.bitboard());
    }

    public static int heuristicaPermutaciones(Estado estado) {
        return heuristicaPermutaciones(estado.bitboard());
    }

    // -------------------------------------------------------------------------
    // Versiones sobre el bitboard
    // -------------------------------------------------------------------------

    /** Suma de distancias toroidales de fila y de columna de todas las fichas. */
    public static int heuristicaManhattanToroidal(long tablero) {
        return sumaFilas(tablero) + sumaColumnas(tablero);
    }

    /** max(ceil(sumaFilas / 4), ceil(sumaColumnas / 4)). Admisible. */
    public static int heuristicaManhattanAdmisible(long tablero) {
        return Math.max(posicionalFilas(tablero), posicionalColumnas(tablero));
    }

    /**
     * Maximo de la componente posicional (filas y columnas) y de la de orden
     * interno (filas y columnas). NO es admisible: el orden interno cuenta
     * conflictos por linea y una accion acoplada puede resolver a la vez
     * conflictos de una fila y de otras lineas.
     */
    public static int heuristicaPermutaciones(long tablero) {
        return Math.max(
                Math.max(posicionalFilas(tablero), posicionalColumnas(tablero)),
                Math.max(ordenFilas(tablero), ordenColumnas(tablero)));
    }

    // -------------------------------------------------------------------------
    // Componentes (publicas para poder comprobarlas con la hoja de tablas)
    // -------------------------------------------------------------------------

    /** Suma de distancias toroidales de fila (Σdf). */
    public static int sumaFilas(long tablero) {
        int suma = 0;
        for (int casilla = 0; casilla < NUM_CASILLAS; casilla++) {
            int ficha = ficha(tablero, casilla);
            suma += distancia(casilla / LADO, ficha / LADO);
        }
        return suma;
    }

    /** Suma de distancias toroidales de columna (Σdc). */
    public static int sumaColumnas(long tablero) {
        int suma = 0;
        for (int casilla = 0; casilla < NUM_CASILLAS; casilla++) {
            int ficha = ficha(tablero, casilla);
            suma += distancia(casilla % LADO, ficha % LADO);
        }
        return suma;
    }

    /** ceil(Σdf / 4). */
    public static int posicionalFilas(long tablero) {
        return (sumaFilas(tablero) + LADO - 1) / LADO;
    }

    /** ceil(Σdc / 4). */
    public static int posicionalColumnas(long tablero) {
        return (sumaColumnas(tablero) + LADO - 1) / LADO;
    }

    /**
     * Orden interno de las filas. En cada fila se miran las fichas que ya estan
     * en su fila meta y el giro que necesita cada una para llegar a su columna
     * ((columnaMeta - columna) mod 4). Si todas necesitan el mismo giro, un solo
     * desplazamiento de la fila las coloca; cada giro distinto de mas es un
     * conflicto. Se suman (giros distintos - 1) de cada fila.
     */
    public static int ordenFilas(long tablero) {
        int total = 0;
        for (int fila = 0; fila < LADO; fila++) {
            int giros = 0; // bit k = alguna ficha necesita el giro k
            for (int columna = 0; columna < LADO; columna++) {
                int ficha = ficha(tablero, fila * LADO + columna);
                if (ficha / LADO == fila) {
                    giros |= 1 << ((ficha % LADO - columna) & (LADO - 1));
                }
            }
            total += Math.max(0, Integer.bitCount(giros) - 1);
        }
        return total;
    }

    /** Orden interno de las columnas: lo mismo que ordenFilas, en vertical. */
    public static int ordenColumnas(long tablero) {
        int total = 0;
        for (int columna = 0; columna < LADO; columna++) {
            int giros = 0;
            for (int fila = 0; fila < LADO; fila++) {
                int ficha = ficha(tablero, fila * LADO + columna);
                if (ficha % LADO == columna) {
                    giros |= 1 << ((ficha / LADO - fila) & (LADO - 1));
                }
            }
            total += Math.max(0, Integer.bitCount(giros) - 1);
        }
        return total;
    }

    /** Distancia en un anillo de 4 posiciones. */
    private static int distancia(int a, int b) {
        int d = Math.abs(a - b);
        return Math.min(d, LADO - d);
    }
}
