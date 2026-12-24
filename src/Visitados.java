import it.unimi.dsi.fastutil.longs.Long2FloatOpenHashMap;

/**
 * Tabla de estados visitados: asocia el bitboard de cada estado con el mejor
 * valor (coste g) con el que se ha alcanzado hasta ahora.
 *
 * Guardar el valor, y no solo "este estado ya se vio", es lo que permite
 * reabrir un estado cuando se llega a el por un camino mejor. Hace falta en
 * PROFUNDIDAD con limite: un estado visto primero a profundidad 9 tiene los
 * sucesores recortados por el limite, y si luego se alcanza a profundidad 3
 * debe explorarse de nuevo.
 *
 * Usa un mapa de fastutil con claves long y valores float primitivos (sin
 * boxing): unos 12 bytes por casilla, y la tabla es exacta, sin falsos
 * positivos.
 */
public final class Visitados {

    private final Long2FloatOpenHashMap mapa = new Long2FloatOpenHashMap();

    public Visitados() {
        // Un estado ausente se comporta como si se hubiera alcanzado con coste infinito.
        mapa.defaultReturnValue(Float.POSITIVE_INFINITY);
    }

    /**
     * Registra el estado si es nuevo o si el valor mejora (es menor que) el que
     * habia. Devuelve true si se registro, es decir, si merece la pena encolar
     * el nodo; false si hay que descartarlo.
     */
    public boolean registrarSiMejor(long estado, float valor) {
        if (valor < mapa.get(estado)) {
            mapa.put(estado, valor);
            return true;
        }
        return false;
    }

    /** Mejor valor registrado para el estado, o +infinito si no se ha visitado. */
    public float mejorValor(long estado) {
        return mapa.get(estado);
    }

    /**
     * Olvida el estado si su mejor valor registrado es exactamente el indicado.
     * Lo usa SMA* al podar una hoja: si la tabla siguiera recordando ese coste,
     * el padre no podria regenerar el hijo podado cuando lo reexpanda, porque
     * registrarSiMejor lo rechazaria por no mejorar.
     */
    public void olvidar(long estado, float valor) {
        if (mapa.get(estado) == valor) {
            mapa.remove(estado);
        }
    }

    /** Numero de estados distintos registrados. */
    public int tamano() {
        return mapa.size();
    }
}
