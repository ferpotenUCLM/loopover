import java.util.function.LongToIntFunction;

/**
 * Motor de busqueda en grafo sobre el espacio de estados del Loopover.
 *
 * Todas las estrategias comparten el mismo esquema y solo difieren en la clave
 * de prioridad (Nodo.valor) con la que se ordena la frontera: el nodo de menor
 * clave es el siguiente en expandirse.
 *
 *   ANCHURA            clave = profundidad          (el mas superficial primero)
 *   PROFUNDIDAD        clave = -profundidad         (el mas profundo primero)
 *   COSTO_UNIFORME     clave = g(n)                 (menor coste acumulado)
 *   VORAZ              clave = h(n)                 (el que parece mas cerca)
 *   A_ESTRELLA         clave = g(n) + w * h(n)      (w = 1: A*; w > 1: Weighted A*)
 *   A_ESTRELLA_ACOTADA igual que A*, con el arbol limitado a maxNodosArbol (SMA*)
 *
 * A igualdad de clave sale el nodo mas antiguo (ver Nodo.compareTo).
 *
 * Test de meta:
 *   - ANCHURA, PROFUNDIDAD y VORAZ lo hacen al GENERAR cada sucesor: ahorra un
 *     nivel completo y no compromete nada (anchura con coste unitario ya
 *     encuentra la meta a profundidad minima; las otras dos no son optimas).
 *   - COSTO_UNIFORME, A* y SMA* lo hacen al EXTRAER, que es cuando g(n) esta
 *     garantizado como minimo (con heuristica admisible).
 *
 * Estados repetidos: antes de encolar un sucesor se consulta Visitados con su
 * coste g; solo se encola si el estado es nuevo o se alcanza con menor coste.
 * Cuando un nodo sale de la frontera se descarta si ya hay un camino mejor a su
 * estado (entrada obsoleta).
 */
public final class Busqueda {

    public enum Estrategia {
        PROFUNDIDAD,
        ANCHURA,
        COSTO_UNIFORME,
        VORAZ,
        A_ESTRELLA,
        A_ESTRELLA_ACOTADA
    }

    private static final int MAX_NODOS_ARBOL_POR_DEFECTO = 10_000_000;

    /** Bitboard del estado resuelto: ficha i en la casilla i. */
    static final long BITBOARD_META = 0xFEDCBA98_76543210L;

    private final Estado estadoInicial;
    private final Estrategia estrategia;
    private final int profundidadMaxima;
    private final int maxNodosArbol;
    private final LongToIntFunction heuristica;
    private final long maxVisitados;
    private final double peso;
    private final long maxReexpansiones;

    // Estadisticas de la ultima busqueda
    private int expandidos;
    private int visitados;
    private long tiempoMs;
    private boolean limiteAlcanzado;
    private boolean limiteReexpansiones;
    private boolean arbolLleno;
    private boolean profundidadAlcanzada;
    private long reexpansiones;
    private int maxNodosEnArbol;

    // Estado interno de SMA*
    private int nodosEnArbol;
    private Frontera frontera;
    private Visitados tabla;
    private Nodo enExpansion;

    public Busqueda(Estado estadoInicial, Estrategia estrategia, int profundidadMaxima) {
        this(estadoInicial, estrategia, profundidadMaxima, MAX_NODOS_ARBOL_POR_DEFECTO);
    }

    public Busqueda(Estado estadoInicial, Estrategia estrategia, int profundidadMaxima,
                    int maxNodosArbol) {
        this(estadoInicial, estrategia, profundidadMaxima, maxNodosArbol, null);
    }

    public Busqueda(Estado estadoInicial, Estrategia estrategia, int profundidadMaxima,
                    int maxNodosArbol, LongToIntFunction heuristica) {
        this(estadoInicial, estrategia, profundidadMaxima, maxNodosArbol, heuristica, 0L);
    }

    public Busqueda(Estado estadoInicial, Estrategia estrategia, int profundidadMaxima,
                    int maxNodosArbol, LongToIntFunction heuristica, long maxVisitados) {
        this(estadoInicial, estrategia, profundidadMaxima, maxNodosArbol, heuristica,
                maxVisitados, 1.0, 0L);
    }

    /**
     * @param heuristica       h(n) sobre el bitboard; null equivale a h = 0.
     * @param maxVisitados     limite de estados visitados; 0 significa ilimitado.
     * @param peso             w de f = g + w*h en A* y SMA* (1 = A* clasico).
     * @param maxReexpansiones techo de reexpansiones de SMA*; 0 = ilimitado.
     */
    public Busqueda(Estado estadoInicial, Estrategia estrategia, int profundidadMaxima,
                    int maxNodosArbol, LongToIntFunction heuristica, long maxVisitados,
                    double peso, long maxReexpansiones) {
        if (estadoInicial == null) {
            throw new IllegalArgumentException("Falta el estado inicial");
        }
        if (estrategia == null) {
            throw new IllegalArgumentException("Falta la estrategia");
        }
        if (profundidadMaxima < 0) {
            throw new IllegalArgumentException(
                    "La profundidad maxima no puede ser negativa: " + profundidadMaxima);
        }
        if (maxNodosArbol <= 0) {
            throw new IllegalArgumentException(
                    "El maximo de nodos del arbol debe ser positivo: " + maxNodosArbol);
        }
        if (maxVisitados < 0) {
            throw new IllegalArgumentException(
                    "El maximo de estados visitados no puede ser negativo: " + maxVisitados);
        }
        if (!(peso >= 1.0) || Double.isInfinite(peso)) {
            throw new IllegalArgumentException("El peso debe ser un numero >= 1: " + peso);
        }
        if (maxReexpansiones < 0) {
            throw new IllegalArgumentException(
                    "El maximo de reexpansiones no puede ser negativo: " + maxReexpansiones);
        }
        if (estrategia == Estrategia.A_ESTRELLA_ACOTADA && maxNodosArbol < 2) {
            throw new IllegalArgumentException(
                    "A* acotada necesita al menos 2 nodos en el arbol: " + maxNodosArbol);
        }
        this.estadoInicial = estadoInicial;
        this.estrategia = estrategia;
        this.profundidadMaxima = profundidadMaxima;
        this.maxNodosArbol = maxNodosArbol;
        this.heuristica = (heuristica != null) ? heuristica : bitboard -> 0;
        this.maxVisitados = maxVisitados;
        this.peso = peso;
        this.maxReexpansiones = maxReexpansiones;
    }

    /**
     * Ejecuta la busqueda. Devuelve el nodo solucion, o null si no hay solucion
     * dentro de los limites. Las consultas limiteVisitadosAlcanzado(),
     * arbolLleno(), profundidadAlcanzada() y limiteReexpansionesAlcanzado()
     * explican por que.
     */
    public Nodo buscar() {
        final long inicio = System.nanoTime();
        expandidos = 0;
        visitados = 0;
        reexpansiones = 0;
        limiteAlcanzado = false;
        limiteReexpansiones = false;
        arbolLleno = false;
        profundidadAlcanzada = false;
        nodosEnArbol = 0;
        maxNodosEnArbol = 0;
        frontera = new Frontera(maxNodosArbol);
        tabla = new Visitados();
        enExpansion = null;
        try {
            return (estrategia == Estrategia.A_ESTRELLA_ACOTADA) ? buscarAcotada() : buscarGrafo();
        } finally {
            visitados = Math.max(visitados, tabla.tamano());
            tiempoMs = (System.nanoTime() - inicio) / 1_000_000;
            frontera = null;
            tabla = null;
            enExpansion = null;
        }
    }

    // =========================================================================
    // Busqueda en grafo sin limite de memoria (todas salvo SMA*)
    // =========================================================================

    private Nodo buscarGrafo() {
        final boolean testAlGenerar = estrategia == Estrategia.ANCHURA
                || estrategia == Estrategia.PROFUNDIDAD
                || estrategia == Estrategia.VORAZ;

        Nodo raiz = new Nodo(estadoInicial);
        if (estadoInicial.esResuelto()) {
            return raiz;
        }
        asignarValor(raiz);
        tabla.registrarSiMejor(raiz.bitboard(), raiz.costoAcumulado());
        frontera.insertar(raiz);

        while (!frontera.vacia()) {
            Nodo n = frontera.extraerMejor();

            // Entrada obsoleta: despues de encolarla se hallo un camino mejor.
            if (n.costoAcumulado() > tabla.mejorValor(n.bitboard())) {
                continue;
            }
            if (!testAlGenerar && n.bitboard() == BITBOARD_META) {
                return n;
            }
            if (n.profundidad() >= profundidadMaxima) {
                profundidadAlcanzada = true;
                continue;
            }

            expandidos++;
            for (Sucesor s : n.estado().sucesores()) {
                if (testAlGenerar) {
                    if (s.estado().esResuelto()) {
                        return new Nodo(n, s);
                    }
                    // Un hijo en el limite de profundidad no se puede expandir
                    // y no es meta: no merece ocupar frontera ni tabla.
                    if (n.profundidad() + 1 >= profundidadMaxima) {
                        profundidadAlcanzada = true;
                        continue;
                    }
                }
                float g = n.costoAcumulado() + s.costo();
                if (!tabla.registrarSiMejor(s.estado().bitboard(), g)) {
                    continue;
                }
                if (maxVisitados > 0 && tabla.tamano() >= maxVisitados) {
                    limiteAlcanzado = true;
                    return null;
                }
                Nodo hijo = new Nodo(n, s);
                asignarValor(hijo);
                frontera.insertar(hijo);
            }
        }
        return null;
    }

    // =========================================================================
    // SMA*: A* con el arbol limitado a maxNodosArbol nodos
    // =========================================================================

    /*
     * Invariantes:
     *  - Arbol = raiz + todos los nodos generados que no se han podado.
     *  - Las hojas del arbol estan en la frontera; un nodo interno (con hijos
     *    vivos) no esta. El nodo que se esta expandiendo tampoco.
     *  - Cuando un nodo pierde su ultimo hijo vivo vuelve a ser hoja: si tiene
     *    hijos podados vuelve a la frontera con el valor respaldado (el menor
     *    de los olvidados); si no, es un callejon sin salida y se retira.
     *  - f nunca decrece de padre a hijo (pathmax), asi que el valor respaldado
     *    es una cota inferior valida del coste por debajo del nodo.
     */
    private Nodo buscarAcotada() {
        Nodo raiz = new Nodo(estadoInicial);
        if (estadoInicial.esResuelto()) {
            return raiz;
        }
        asignarValor(raiz);
        tabla.registrarSiMejor(raiz.bitboard(), raiz.costoAcumulado());
        frontera.insertar(raiz);
        nodosEnArbol = 1;
        maxNodosEnArbol = 1;

        while (!frontera.vacia()) {
            Nodo n = frontera.extraerMejor();

            // El mejor tiene f infinito: no queda ningun camino dentro de los limites.
            if (n.agotado()) {
                return null;
            }
            // Entrada obsoleta: hay un camino mejor a su estado en el arbol.
            if (n.costoAcumulado() > tabla.mejorValor(n.bitboard())) {
                retirarDelArbol(n);
                continue;
            }
            if (n.bitboard() == BITBOARD_META) {
                return n;
            }

            int pendientes;
            if (!n.expandido()) {
                pendientes = -1; // los 32 bits: todas las acciones
                n.marcarExpandido();
                expandidos++;
            } else {
                pendientes = n.hijosPodados();
                n.reexpandir();
                reexpansiones++;
                if (maxReexpansiones > 0 && reexpansiones > maxReexpansiones) {
                    limiteReexpansiones = true;
                    return null;
                }
            }

            enExpansion = n;
            Estado estado = n.estado();
            for (int accion : Estado.ACCIONES) {
                if ((pendientes & (1 << accion)) == 0) {
                    continue;
                }
                Estado sucesor = estado.aplicar(accion);
                float g = n.costoAcumulado() + 1.0f;
                if (!tabla.registrarSiMejor(sucesor.bitboard(), g)) {
                    continue;
                }
                if (maxVisitados > 0 && tabla.tamano() >= maxVisitados) {
                    limiteAlcanzado = true;
                    return null;
                }
                Nodo hijo = new Nodo(n, new Sucesor(accion, sucesor, 1.0f));
                asignarValor(hijo);
                if (hijo.valor() < n.valor()) {
                    hijo.fijarValor(n.valor()); // pathmax
                }
                if (!sucesor.esResuelto() && hijo.profundidad() >= profundidadMaxima) {
                    hijo.fijarValor(Nodo.INFINITO); // no se podra expandir
                    profundidadAlcanzada = true;
                }

                // Hacer sitio antes de meter al hijo en el arbol.
                boolean cabe = true;
                while (nodosEnArbol >= maxNodosArbol) {
                    arbolLleno = true;
                    if (!hacerSitio()) {
                        cabe = false;
                        break;
                    }
                }
                if (!cabe) {
                    // Ni la peor hoja se puede olvidar: el hijo nace ya podado.
                    tabla.olvidar(hijo.bitboard(), hijo.costoAcumulado());
                    n.respaldarMinimo(hijo.valor());
                    n.marcarHijoPodado(accion);
                    continue;
                }
                nodosEnArbol++;
                if (nodosEnArbol > maxNodosEnArbol) {
                    maxNodosEnArbol = nodosEnArbol;
                }
                n.sumarHijo();
                frontera.insertar(hijo);
            }
            enExpansion = null;

            if (n.hijosVivos() == 0) {
                if (n.tieneHijosPendientes() && nodosEnArbol >= maxNodosArbol
                        && frontera.vacia()) {
                    // El camino hasta n ya llena el arbol: no cabe ni un hijo.
                    return null;
                }
                quedarseSinHijos(n);
            }
        }
        return null;
    }

    /**
     * Olvida la peor hoja de la frontera (nunca la raiz) y respalda su valor en
     * el padre. Devuelve false si no hay ninguna hoja que podar.
     */
    private boolean hacerSitio() {
        Nodo hoja = frontera.eliminarPeorHojaNoRaiz();
        if (hoja == null) {
            return false;
        }
        nodosEnArbol--;
        tabla.olvidar(hoja.bitboard(), hoja.costoAcumulado());
        Nodo padre = hoja.padre();
        if (padre != null) {
            padre.respaldarMinimo(hoja.valor());
            padre.marcarHijoPodado(hoja.accion());
            padre.restarHijo();
            if (padre.hijosVivos() == 0 && padre != enExpansion) {
                quedarseSinHijos(padre);
            }
        }
        return true;
    }

    /** Saca del arbol una hoja dominada (sin respaldo: hay un camino mejor). */
    private void retirarDelArbol(Nodo hoja) {
        if (hoja.esRaiz()) {
            return;
        }
        nodosEnArbol--;
        Nodo padre = hoja.padre();
        padre.restarHijo();
        if (padre.hijosVivos() == 0 && padre != enExpansion) {
            quedarseSinHijos(padre);
        }
    }

    /**
     * Un nodo ha perdido su ultimo hijo vivo. Si tiene hijos podados vuelve a la
     * frontera con el valor respaldado; si no, es un callejon sin salida.
     */
    private void quedarseSinHijos(Nodo nodo) {
        if (nodo.tieneHijosPendientes()) {
            if (!frontera.contiene(nodo)) {
                nodo.fijarValor(Math.max(nodo.valor(), nodo.minimoOlvidado()));
                frontera.insertar(nodo);
            }
        } else {
            retirarDelArbol(nodo);
        }
    }

    /** Fija la clave de prioridad del nodo segun la estrategia. */
    private void asignarValor(Nodo nodo) {
        switch (estrategia) {
            case ANCHURA -> nodo.fijarValor(nodo.profundidad());
            case PROFUNDIDAD -> nodo.fijarValor(-nodo.profundidad());
            // valor es int: el coste es entero (en este problema siempre es 1).
            case COSTO_UNIFORME -> nodo.fijarValor(Math.round(nodo.costoAcumulado()));
            case VORAZ -> {
                int h = heuristica.applyAsInt(nodo.bitboard());
                nodo.fijarHeuristica(h);
                nodo.fijarValor(h);
            }
            case A_ESTRELLA, A_ESTRELLA_ACOTADA -> {
                int h = heuristica.applyAsInt(nodo.bitboard());
                nodo.fijarHeuristica(h);
                long f = Math.round(nodo.costoAcumulado() + peso * h);
                nodo.fijarValor((int) Math.min(f, Nodo.INFINITO - 1L));
            }
            default -> throw new IllegalStateException("Estrategia no soportada: " + estrategia);
        }
    }

    // =========================================================================
    // Estadisticas
    // =========================================================================

    /** Nodos de los que se generaron sucesores en la ultima busqueda. */
    public int nodosExpandidos() {
        return expandidos;
    }

    /** Estados distintos registrados en la tabla en la ultima busqueda. */
    public int estadosVisitados() {
        return visitados;
    }

    /** Duracion de la ultima busqueda en milisegundos. */
    public long tiempoMs() {
        return tiempoMs;
    }

    /** True si la ultima busqueda se aborto por alcanzar maxVisitados. */
    public boolean limiteVisitadosAlcanzado() {
        return limiteAlcanzado;
    }

    /** True si SMA* se corto por superar el techo de reexpansiones. */
    public boolean limiteReexpansionesAlcanzado() {
        return limiteReexpansiones;
    }

    /** True si el arbol de SMA* llego a maxNodosArbol y hubo que podar. */
    public boolean arbolLleno() {
        return arbolLleno;
    }

    /** True si algun nodo quedo sin expandir por el limite de profundidad. */
    public boolean profundidadAlcanzada() {
        return profundidadAlcanzada;
    }

    /** Reexpansiones de nodos cuyos hijos se habian podado (solo SMA*). */
    public long reexpansiones() {
        return reexpansiones;
    }

    /** Maximo de nodos que llego a tener el arbol a la vez (solo SMA*). */
    public int maxNodosEnArbol() {
        return maxNodosEnArbol;
    }
}
