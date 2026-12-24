import java.util.concurrent.Callable;
import java.util.function.LongToIntFunction;

import picocli.CommandLine;
import picocli.CommandLine.Command;
import picocli.CommandLine.Option;

@Command(
        name = "solve",
        description = "Resuelve un estado del puzzle Loopover mediante búsqueda y muestra la secuencia de acciones."
)
public class ComandoBusqueda implements Callable<Integer> {

    // -h es la heuristica, asi que la ayuda solo va por --help.
    @Option(names = "--help", usageHelp = true, description = "Muestra esta ayuda y termina.")
    private boolean ayuda;

    @Option(names = "-s", required = true, description = "Estado como secuencia de 32 digitos.")
    private String estado;

    @Option(names = {"-e", "--estrategia"},
            description = "Estrategia de búsqueda: PROFUNDIDAD, ANCHURA, COSTO_UNIFORME, VORAZ, A_ESTRELLA o A_ESTRELLA_ACOTADA. Por defecto A_ESTRELLA.")
    private Busqueda.Estrategia estrategia = Busqueda.Estrategia.A_ESTRELLA;

    @Option(names = {"-p", "--profundidad"},
            description = "Profundidad máxima de búsqueda. Obligatoria con PROFUNDIDAD; por defecto 1000 en el resto.")
    private Integer profundidadMaxima;

    @Option(names = {"-c", "--capacidad"},
            description = "Número máximo de nodos del árbol en memoria (SMA*). Obligatorio para A_ESTRELLA_ACOTADA.")
    private Integer capacidad;

    @Option(names = {"-h", "--heuristica"},
            description = "Heurística para VORAZ, A_ESTRELLA y A_ESTRELLA_ACOTADA: MANHATTAN (toroidal, por defecto; no admisible), "
                    + "CERO, MANHATTAN_ADMISIBLE, PERMUTACIONES (no admisible), PARES_8, IMPARES_8, L_7, "
                    + "PBD_8 (máximo de pares e impares), PBD_8_L (máximo de pares, impares y L) "
                    + "o PBD_8_SUMA (no admisible, no garantiza óptimo).")
    private Heuristica elegida = Heuristica.MANHATTAN;

    @Option(names = {"-m", "--max-visitados"},
            description = "Límite de estados visitados para abortar la búsqueda antes de quedarse sin memoria. 0 = ilimitado (por defecto).")
    private long maxVisitados = 0L;

    @Option(names = {"-w", "--peso"},
            description = "Peso w de f = g + w*h en A* (Weighted A*). 1 = A* clásico (por defecto); con w > 1 la solución puede costar hasta w veces el óptimo.")
    private double peso = 1.0;

    @Option(names = {"-r", "--max-reexpansiones"},
            description = "Techo de reexpansiones de A_ESTRELLA_ACOTADA. 0 = ilimitado (por defecto).")
    private long maxReexpansiones = 0L;

    @Option(names = {"-v", "--verbose"}, description = "Muestra estadísticas de la búsqueda.")
    private boolean verbose;

    enum Heuristica {
        MANHATTAN,
        CERO,
        MANHATTAN_ADMISIBLE,
        PERMUTACIONES,
        PARES_8,
        IMPARES_8,
        L_7,
        PBD_8,
        PBD_8_L,
        PBD_8_SUMA
    }

    @Override
    public Integer call() {
        Estado actual;
        try {
            actual = new Estado(estado);
        } catch (IllegalArgumentException e) {
            System.err.println("Error en el estado: " + e.getMessage());
            return 1;
        }

        Busqueda busqueda;
        try {
            if (estrategia == Busqueda.Estrategia.PROFUNDIDAD && profundidadMaxima == null) {
                throw new IllegalArgumentException(
                        "La búsqueda en PROFUNDIDAD requiere indicar la profundidad máxima con -p");
            }
            if (estrategia == Busqueda.Estrategia.A_ESTRELLA_ACOTADA && capacidad == null) {
                throw new IllegalArgumentException(
                        "A* acotada requiere indicar el máximo de nodos del árbol con -c");
            }
            int profundidad = (profundidadMaxima != null) ? profundidadMaxima : 1000;
            LongToIntFunction heuristica = usaHeuristica(estrategia)
                    ? resolverHeuristica(elegida) : null;
            busqueda = new Busqueda(actual, estrategia, profundidad,
                    capacidad != null ? capacidad : 10_000_000, heuristica, maxVisitados,
                    peso, maxReexpansiones);
        } catch (IllegalArgumentException | java.io.IOException e) {
            System.err.println("Error de configuración: " + e.getMessage());
            return 1;
        }

        Nodo solucion;
        try {
            solucion = busqueda.buscar();
        } catch (OutOfMemoryError e) {
            System.err.println("Búsqueda abortada: memoria agotada. Limita los estados con -m, "
                    + "usa A_ESTRELLA_ACOTADA con -c o una heurística más informada.");
            return 1;
        }
        if (solucion == null) {
            System.err.println(explicarFallo(busqueda));
            if (verbose) {
                System.err.println(estadisticas(busqueda, -1));
            }
            return 1;
        }

        if (solucion.esRaiz()) {
            System.out.println("(ya resuelto)");
        } else {
            System.out.println(solucion.caminoComoTexto());
        }
        if (verbose) {
            System.out.println(estadisticas(busqueda, solucion.profundidad()));
        }
        return CommandLine.ExitCode.OK;
    }

    private String explicarFallo(Busqueda busqueda) {
        if (busqueda.limiteVisitadosAlcanzado()) {
            return "Búsqueda abortada: se alcanzó el límite de " + maxVisitados
                    + " estados visitados. El espacio de estados 4x4 es enorme; "
                    + "usa una heurística más informada, limita el árbol con -c o sube -m.";
        }
        if (busqueda.limiteReexpansionesAlcanzado()) {
            return "Búsqueda abortada: se superó el techo de " + maxReexpansiones + " reexpansiones.";
        }
        if (busqueda.arbolLleno() && estrategia == Busqueda.Estrategia.A_ESTRELLA_ACOTADA) {
            return "No se encontró solución: el árbol llegó a " + capacidad
                    + " nodos y no cabe el camino necesario; sube -c.";
        }
        if (busqueda.profundidadAlcanzada()) {
            return "No se encontró solución dentro del límite de profundidad "
                    + (profundidadMaxima != null ? profundidadMaxima : 1000) + ".";
        }
        return "No se encontró solución.";
    }

    private String estadisticas(Busqueda busqueda, int profundidad) {
        StringBuilder sb = new StringBuilder();
        sb.append("profundidad=").append(profundidad)
                .append(", nodosExpandidos=").append(busqueda.nodosExpandidos())
                .append(", estadosVisitados=").append(busqueda.estadosVisitados());
        if (estrategia == Busqueda.Estrategia.A_ESTRELLA_ACOTADA) {
            sb.append(", reexpansiones=").append(busqueda.reexpansiones())
                    .append(", maxNodosArbol=").append(busqueda.maxNodosEnArbol())
                    .append(", arbolLleno=").append(busqueda.arbolLleno());
        }
        sb.append(", tiempo=").append(busqueda.tiempoMs()).append("ms");
        return sb.toString();
    }

    private static boolean usaHeuristica(Busqueda.Estrategia estrategia) {
        return estrategia == Busqueda.Estrategia.VORAZ
                || estrategia == Busqueda.Estrategia.A_ESTRELLA
                || estrategia == Busqueda.Estrategia.A_ESTRELLA_ACOTADA;
    }

    static LongToIntFunction resolverHeuristica(Heuristica elegida) throws java.io.IOException {
        return switch (elegida) {
            case MANHATTAN -> Heuristicas::heuristicaManhattanToroidal;
            case CERO -> tablero -> 0;
            case MANHATTAN_ADMISIBLE -> Heuristicas::heuristicaManhattanAdmisible;
            case PERMUTACIONES -> Heuristicas::heuristicaPermutaciones;
            case PARES_8 -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.PARES_8);
            case IMPARES_8 -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.IMPARES_8);
            case L_7 -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.L_7);
            case PBD_8 -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.PBD_8);
            case PBD_8_L -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.PBD_8_L);
            case PBD_8_SUMA -> new HeuristicasPBD().funcion(HeuristicasPBD.Tipo.PBD_8_SUMA);
        };
    }
}
