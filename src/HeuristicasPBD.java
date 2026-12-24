import java.io.IOException;
import java.util.function.LongToIntFunction;

/**
 * Heuristicas basadas en Pattern Databases.
 *
 *   PARES_8    PBD de las piezas pares 0,2,..,14           (admisible)
 *   IMPARES_8  PBD de las piezas impares 1,3,..,15         (admisible)
 *   PBD_8      max(pares, impares)                         (admisible)
 *   PBD_8_L    max(pares, impares, L)                      (admisible, la mas informada)
 *   PBD_8_SUMA pares + impares                             (NO admisible)
 *
 * La suma no es admisible porque las tablas no son aditivas: cada entrada
 * cuenta TODAS las acciones, tambien las que mueven piezas del otro patron, y
 * una misma accion acoplada mueve a la vez piezas pares e impares.
 */
public final class HeuristicasPBD {

    public static final String RECURSO_PARES   = "/pdb8.dat";
    public static final String RECURSO_IMPARES = "/pdb8_impares.dat";
    public static final String RECURSO_L       = "/pdb7_L.dat";

    /** Patron L: la primera fila y la primera columna (7 piezas). */
    public static final int[] PIEZAS_L = {0, 1, 2, 3, 4, 8, 12};

    public enum Tipo { PARES_8, IMPARES_8, PBD_8, PBD_8_L, PBD_8_SUMA, L_7 }

    private final PBD pares;
    private final PBD impares;
    private final PBD l;

    public HeuristicasPBD() throws IOException {
        this(PBD.desdeRecurso(RECURSO_PARES, 0),
                PBD.desdeRecurso(RECURSO_IMPARES, 1),
                PBD.desdeRecurso(RECURSO_L, PIEZAS_L));
    }

    /** Constructor con tablas ya cargadas (util en las pruebas). */
    public HeuristicasPBD(PBD pares, PBD impares, PBD l) {
        this.pares = pares;
        this.impares = impares;
        this.l = l;
    }

    /** Heuristica del tipo indicado, sobre el bitboard. */
    public LongToIntFunction funcion(Tipo tipo) {
        return switch (tipo) {
            case PARES_8 -> this::valorPares;
            case IMPARES_8 -> this::valorImpares;
            case PBD_8 -> this::valorMaximo;
            case PBD_8_L -> this::valorMaximoConL;
            case PBD_8_SUMA -> this::valorSuma;
            case L_7 -> this::valorL;
        };
    }

    public int valorPares(long tablero)   { return pares.valor(tablero); }
    public int valorImpares(long tablero) { return impares.valor(tablero); }
    public int valorL(long tablero)       { return l.valor(tablero); }

    public int valorMaximo(long tablero) {
        return Math.max(valorPares(tablero), valorImpares(tablero));
    }

    public int valorMaximoConL(long tablero) {
        return Math.max(valorMaximo(tablero), valorL(tablero));
    }

    public int valorSuma(long tablero) {
        return valorPares(tablero) + valorImpares(tablero);
    }

    // Versiones sobre Estado
    public int valorPares(Estado estado)      { return valorPares(estado.bitboard()); }
    public int valorImpares(Estado estado)    { return valorImpares(estado.bitboard()); }
    public int valorL(Estado estado)          { return valorL(estado.bitboard()); }
    public int valorMaximo(Estado estado)     { return valorMaximo(estado.bitboard()); }
    public int valorMaximoConL(Estado estado) { return valorMaximoConL(estado.bitboard()); }
    public int valorSuma(Estado estado)       { return valorSuma(estado.bitboard()); }

    public PBD pares()   { return pares; }
    public PBD impares() { return impares; }
    public PBD l()       { return l; }
}
