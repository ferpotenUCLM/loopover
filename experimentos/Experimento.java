import java.io.PrintWriter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.function.LongToIntFunction;

/**
 * Experimento reproducible: mismos tableros, distintas estrategias.
 *
 * Genera tableros cuyo optimo es EXACTAMENTE d (mezcla hacia atras con las
 * acciones inversas y comprobacion con A* + PBD_8_L) y los resuelve con cada
 * configuracion. Escribe un CSV con una fila por ejecucion.
 *
 *   java -Xmx6g -cp target/loopover.jar experimentos/Experimento.java datos.csv 20 9
 */
public class Experimento {

    static final long LIMITE = 3_000_000L;

    record Config(String nombre, Busqueda.Estrategia e, String h, LongToIntFunction f, double w) {}

    public static void main(String[] a) throws Exception {
        String salida = a[0];
        int porDistancia = Integer.parseInt(a[1]);
        int dMax = Integer.parseInt(a[2]);
        HeuristicasPBD pbd = new HeuristicasPBD();

        Map<String, LongToIntFunction> hs = new LinkedHashMap<>();
        hs.put("MANHATTAN", Heuristicas::heuristicaManhattanToroidal);
        hs.put("MANHATTAN_ADMISIBLE", Heuristicas::heuristicaManhattanAdmisible);
        hs.put("PERMUTACIONES", Heuristicas::heuristicaPermutaciones);
        hs.put("L_7", pbd.funcion(HeuristicasPBD.Tipo.L_7));
        hs.put("PBD_8", pbd.funcion(HeuristicasPBD.Tipo.PBD_8));
        hs.put("PBD_8_L", pbd.funcion(HeuristicasPBD.Tipo.PBD_8_L));
        hs.put("PBD_8_SUMA", pbd.funcion(HeuristicasPBD.Tipo.PBD_8_SUMA));

        List<Config> cs = new ArrayList<>();
        cs.add(new Config("ANCHURA", Busqueda.Estrategia.ANCHURA, "CERO", b -> 0, 1));
        cs.add(new Config("VORAZ_MANHATTAN", Busqueda.Estrategia.VORAZ, "MANHATTAN", hs.get("MANHATTAN"), 1));
        for (var h : hs.entrySet()) {
            cs.add(new Config("A_" + h.getKey(), Busqueda.Estrategia.A_ESTRELLA, h.getKey(), h.getValue(), 1));
        }
        for (double w : new double[] {1.5, 2, 3}) {
            cs.add(new Config("A_PBD_8_L_w" + w, Busqueda.Estrategia.A_ESTRELLA, "PBD_8_L", hs.get("PBD_8_L"), w));
        }

        Random azar = new Random(2026);
        int[][] inversas = accionesInversas();
        try (PrintWriter out = new PrintWriter(salida, "UTF-8")) {
            out.println("tablero,optimo,configuracion,peso,h_inicial,resuelto,longitud,expandidos,visitados,ms");
            for (int d = 1; d <= dMax; d++) {
                int hechos = 0;
                while (hechos < porDistancia) {
                    long t = Busqueda.BITBOARD_META;
                    for (int i = 0; i < d; i++) {
                        t = mover(t, inversas[azar.nextInt(32)]);
                    }
                    Estado estado = new Estado(t);
                    Busqueda ref = new Busqueda(estado, Busqueda.Estrategia.A_ESTRELLA, 1000,
                            10_000_000, hs.get("PBD_8_L"), 0);
                    Nodo optimo = ref.buscar();
                    if (optimo.profundidad() != d) {
                        continue; // la mezcla tenia un atajo: no sirve para esta distancia
                    }
                    hechos++;
                    for (Config c : cs) {
                        Busqueda b = new Busqueda(estado, c.e, 1000, 10_000_000, c.f, LIMITE, c.w, 0);
                        Nodo n = b.buscar();
                        out.printf(java.util.Locale.ROOT, "%s,%d,%s,%.1f,%d,%b,%s,%d,%d,%d%n", estado, d, c.nombre, c.w,
                                c.f.applyAsInt(t), n != null, n == null ? "" : n.profundidad(),
                                b.nodosExpandidos(), b.estadosVisitados(), b.tiempoMs());
                    }
                    out.flush();
                }
                System.out.println("distancia " + d + " lista");
            }
        }
    }

    /** A que casilla va cada casilla al DESHACER cada accion: primero la columna, luego la fila. */
    static int[][] accionesInversas() {
        int[][] tabla = new int[32][16];
        for (int a = 0; a < 32; a++) {
            int accion = Estado.ACCIONES[a];
            int fila = accion & 3;
            int columna = (accion >>> 2) & 3;
            int paso = (accion & 16) != 0 ? 1 : -1;
            for (int casilla = 0; casilla < 16; casilla++) {
                int f = casilla / 4;
                int c = casilla % 4;
                if (c == columna) {
                    f = (f - paso) & 3;
                }
                if (f == fila) {
                    c = (c - paso) & 3;
                }
                tabla[a][casilla] = f * 4 + c;
            }
        }
        return tabla;
    }

    static long mover(long t, int[] destino) {
        long r = 0;
        for (int i = 0; i < 16; i++) {
            r |= ((t >>> (4 * i)) & 0xF) << (4 * destino[i]);
        }
        return r;
    }
}
