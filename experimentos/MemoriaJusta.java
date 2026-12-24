import java.util.Random;

/**
 * ¿Sigue siendo optima la solucion de SMA* cuando la memoria va muy justa?
 *
 * Para cada mezcla y cada capacidad resuelve 30 tableros con A* (optimo de
 * referencia) y con SMA*, los dos con MANHATTAN_ADMISIBLE. SMA* se corta a las
 * 3000 reexpansiones para que el experimento termine.
 *
 *   java -cp target/loopover.jar experimentos/MemoriaJusta.java
 */
public class MemoriaJusta {

    static final int TABLEROS = 30;

    public static void main(String[] a) {
        Random azar = new Random(11);
        System.out.println("mezcla,capacidad,optimas,peores,sin_solucion");
        for (int mezcla = 3; mezcla <= 5; mezcla++) {
            for (int capacidad : new int[] {mezcla + 1, 40, 100, 200, 500, 1000}) {
                int optimas = 0;
                int peores = 0;
                int sinSolucion = 0;
                for (int i = 0; i < TABLEROS; i++) {
                    long t = Busqueda.BITBOARD_META;
                    for (int k = 0; k < mezcla; k++) {
                        t = deshacer(t, Estado.ACCIONES[azar.nextInt(32)]);
                    }
                    Estado e = new Estado(t);
                    int optimo = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA, 1000, 1000,
                            Heuristicas::heuristicaManhattanAdmisible, 0).buscar().profundidad();
                    Nodo n = new Busqueda(e, Busqueda.Estrategia.A_ESTRELLA_ACOTADA, 1000, capacidad,
                            Heuristicas::heuristicaManhattanAdmisible, 0, 1, 3_000).buscar();
                    if (n == null) {
                        sinSolucion++;
                    } else if (n.profundidad() == optimo) {
                        optimas++;
                    } else {
                        peores++;
                    }
                }
                System.out.printf("%d,%d,%d,%d,%d%n", mezcla, capacidad, optimas, peores, sinSolucion);
            }
        }
    }

    /** Deshace una accion: primero la columna y despues la fila. */
    static long deshacer(long t, int accion) {
        int fila = accion & 3;
        int columna = (accion >>> 2) & 3;
        int paso = (accion & 16) != 0 ? 1 : -1;
        long r = 0;
        for (int casilla = 0; casilla < 16; casilla++) {
            int f = casilla / 4;
            int c = casilla % 4;
            if (c == columna) {
                f = (f - paso) & 3;
            }
            if (f == fila) {
                c = (c - paso) & 3;
            }
            r |= ((t >>> (4 * casilla)) & 0xF) << (4 * (f * 4 + c));
        }
        return r;
    }
}
