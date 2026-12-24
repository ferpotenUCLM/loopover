import com.google.common.collect.MinMaxPriorityQueue;

import java.util.NoSuchElementException;

/**
 * Frontera de la busqueda: nodos generados pero aun no expandidos.
 *
 * Es un heap min-max (MinMaxPriorityQueue de Guava). En un heap min-max los
 * niveles alternan entre niveles min y niveles max: la raiz guarda el minimo
 * global y el maximo global esta en uno de los dos hijos de la raiz. Por eso
 * se pueden consultar el mejor y el peor nodo en O(1) y extraer cualquiera de
 * los dos en O(log n), sobre un simple array.
 *
 *   - extraerMejor() lo usan todas las estrategias (pollFirst).
 *   - eliminarPeorHojaNoRaiz() lo usa SMA* para olvidar la peor hoja (pollLast).
 *
 * El orden es el de Nodo.compareTo: el unico criterio es valor(), con
 * desempate por el orden de insercion (un identificador creciente). Asi la
 * busqueda es determinista y, a igualdad de valor, sale primero el mas antiguo
 * y se poda primero el mas reciente.
 *
 * maxNodos NO se aplica como tope de la cola: MinMaxPriorityQueue con
 * maximumSize descarta en silencio el elemento mayor al llenarse, sin avisar
 * al padre, y eso pierde informacion. El limite de memoria de SMA* lo gestiona
 * Busqueda contando los nodos del arbol y llamando a eliminarPeorHojaNoRaiz.
 */
public final class Frontera {

    private final MinMaxPriorityQueue<Nodo> cola = MinMaxPriorityQueue.create();
    private final int maxNodos;
    private long siguienteOrden = 0;

    public Frontera(int maxNodos) {
        if (maxNodos <= 0) {
            throw new IllegalArgumentException("maxNodos debe ser positivo: " + maxNodos);
        }
        this.maxNodos = maxNodos;
    }

    /** Capacidad indicada al crear la frontera (la aplica Busqueda en SMA*). */
    public int maxNodos() {
        return maxNodos;
    }

    public int tamano() {
        return cola.size();
    }

    public boolean vacia() {
        return cola.isEmpty();
    }

    /**
     * Indica si ese mismo nodo (identidad, no estado) esta en la frontera. Es
     * O(1): cada nodo lleva una marca que mantienen insertar y las extracciones.
     * Para detectar estados repetidos esta la tabla Visitados.
     */
    public boolean contiene(Nodo nodo) {
        return nodo != null && nodo.enFrontera();
    }

    /** Inserta el nodo, anotando su orden de llegada para desempatar. O(log n). */
    public void insertar(Nodo nodo) {
        if (nodo.enFrontera()) {
            throw new IllegalStateException("El nodo ya esta en la frontera: " + nodo);
        }
        nodo.fijarOrden(siguienteOrden++);
        nodo.fijarEnFrontera(true);
        cola.add(nodo);
    }

    /** Consulta el mejor nodo sin extraerlo, o null si esta vacia. O(1). */
    public Nodo verMejor() {
        return cola.peekFirst();
    }

    /** Consulta el peor nodo sin extraerlo, o null si esta vacia. O(1). */
    public Nodo verPeor() {
        return cola.peekLast();
    }

    /** Extrae el nodo con menor clave (valor, y a igualdad el mas antiguo). O(log n). */
    public Nodo extraerMejor() {
        if (cola.isEmpty()) {
            throw new NoSuchElementException("La frontera esta vacia");
        }
        Nodo n = cola.pollFirst();
        n.fijarEnFrontera(false);
        return n;
    }

    /**
     * Extrae la hoja de mayor clave (a igualdad, la mas reciente) que no sea la
     * raiz del arbol. La raiz nunca se olvida: sin ella se perderia todo el
     * arbol. Devuelve null si no hay ninguna hoja que podar. O(log n).
     */
    public Nodo eliminarPeorHojaNoRaiz() {
        if (cola.isEmpty()) {
            return null;
        }
        Nodo peor = cola.pollLast();
        if (peor.esRaiz()) {
            // La raiz es la peor: se aparta, se toma la siguiente y se devuelve.
            Nodo siguiente = cola.pollLast();
            cola.add(peor);
            if (siguiente == null) {
                return null;
            }
            peor = siguiente;
        }
        peor.fijarEnFrontera(false);
        return peor;
    }
}
