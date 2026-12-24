import it.unimi.dsi.fastutil.objects.ObjectArrayList;
import it.unimi.dsi.fastutil.objects.ObjectList;

import java.util.Collections;
import java.util.Objects;

/**
 * Nodo del arbol de busqueda: un estado alcanzado por un camino concreto desde
 * el estado inicial.
 *
 * Memoria: una busqueda puede mantener millones de nodos vivos, asi que el nodo
 * guarda el estado como bitboard (8 bytes) y solo construye el objeto Estado
 * cuando se pide con estado().
 *
 * Orden: compareTo ordena primero por valor(), que es la clave de prioridad que
 * fija la estrategia (ver Busqueda), y a igualdad por el orden de insercion en
 * la frontera. Ese desempate hace la busqueda determinista y convierte la
 * frontera en una cola FIFO cuando todas las claves son iguales.
 *
 * Igualdad: dos nodos son iguales si representan el mismo estado, sin importar
 * el camino. Por eso compareTo no es consistente con equals (dos nodos distintos
 * pueden tener el mismo estado); la frontera solo usa compareTo para ordenar.
 */
public final class Nodo implements Comparable<Nodo> {

    private static final int SIN_ACCION = -1;

    private final Nodo padre;
    private final long bitboard;
    private final int accion;
    private final int profundidad;
    private final float costoAcumulado;

    private int heuristica;
    private int valor;
    private long orden;

    // -------------------------------------------------------------------------
    // Constructores
    // -------------------------------------------------------------------------

    private Nodo(Nodo padre, int accion, long bitboard, int profundidad, float costoAcumulado) {
        this.padre = padre;
        this.accion = accion;
        this.bitboard = bitboard;
        this.profundidad = profundidad;
        this.costoAcumulado = costoAcumulado;
    }

    /** Nodo raiz: sin padre, sin accion, profundidad 0 y coste acumulado 0. */
    public Nodo(Estado estado) {
        this(null, SIN_ACCION, estado.bitboard(), 0, 0.0f);
    }

    /** Hijo de padre tras aplicar la accion, con coste de accion 1. */
    public Nodo(Nodo padre, int accion) {
        this(padre, accion, 1.0f);
    }

    /** Hijo de padre tras aplicar la accion, con el coste de accion indicado. */
    public Nodo(Nodo padre, int accion, float costoAccion) {
        this(Objects.requireNonNull(padre, "padre"),
                accion,
                padre.estado().aplicar(accion).bitboard(),
                padre.profundidad + 1,
                padre.costoAcumulado + costoAccion);
    }

    /**
     * Hijo construido a partir de un sucesor ya calculado (accion, estado y
     * coste). Evita volver a aplicar la accion. Solo lo usa Busqueda.
     */
    Nodo(Nodo padre, Sucesor sucesor) {
        this(padre,
                sucesor.accion(),
                sucesor.estado().bitboard(),
                padre.profundidad + 1,
                padre.costoAcumulado + sucesor.costo());
    }

    // -------------------------------------------------------------------------
    // Consultas
    // -------------------------------------------------------------------------

    /** Estado del nodo (se reconstruye a partir del bitboard). */
    public Estado estado() {
        return new Estado(bitboard);
    }

    /** Bitboard del estado, sin crear un objeto Estado. Solo lo usa Busqueda. */
    long bitboard() {
        return bitboard;
    }

    /** Nodo padre, o null si es la raiz. */
    public Nodo padre() {
        return padre;
    }

    /** Accion que llevo del padre a este nodo, o -1 si es la raiz. */
    public int accion() {
        return accion;
    }

    /** Numero de acciones desde la raiz. */
    public int profundidad() {
        return profundidad;
    }

    /** g(n): suma de los costes de las acciones desde la raiz. */
    public float costoAcumulado() {
        return costoAcumulado;
    }

    public boolean esRaiz() {
        return padre == null;
    }

    // -------------------------------------------------------------------------
    // Clave de prioridad
    // -------------------------------------------------------------------------

    public void fijarHeuristica(int h) {
        this.heuristica = h;
    }

    public int heuristica() {
        return heuristica;
    }

    /** Clave de prioridad: el nodo con menor valor sale antes de la frontera. */
    public int valor() {
        return valor;
    }

    public void fijarValor(int v) {
        this.valor = v;
    }

    /** Orden de insercion en la frontera (lo asigna Frontera.insertar). */
    void fijarOrden(long orden) {
        this.orden = orden;
    }

    @Override
    public int compareTo(Nodo otro) {
        int c = Integer.compare(valor, otro.valor);
        return (c != 0) ? c : Long.compare(orden, otro.orden);
    }

    // -------------------------------------------------------------------------
    // Contabilidad de memoria acotada (SMA*)
    // -------------------------------------------------------------------------
    //
    // En SMA* el arbol de busqueda tiene un tamano maximo. Cuando se llena, se
    // poda la peor hoja y su padre "recuerda" dos cosas para no perder
    // informacion:
    //   - que accion llevaba a ese hijo (mascara de 32 bits, un bit por accion:
    //     los codigos de accion van de 0 a 31, asi que caben justos en un int);
    //   - el menor valor f de los hijos olvidados (respaldo).
    // Cuando un nodo se queda sin hijos vivos vuelve a ser hoja y entra en la
    // frontera con el valor respaldado; al sacarlo se reexpande y se regeneran
    // solo los hijos podados.

    /** Valor que representa f = infinito: nodo sin solucion dentro de los limites. */
    public static final int INFINITO = Integer.MAX_VALUE;

    private int hijosVivos;
    private int hijosPodados;
    private int minimoOlvidado = INFINITO;
    private boolean expandido;
    private boolean enFrontera;

    /** Un hijo de este nodo ha entrado en el arbol. */
    public void sumarHijo() {
        hijosVivos++;
    }

    /** Un hijo de este nodo ha salido del arbol (podado o descartado). */
    public void restarHijo() {
        if (hijosVivos <= 0) {
            throw new IllegalStateException("El nodo no tiene hijos vivos: " + this);
        }
        hijosVivos--;
    }

    /** Numero de hijos de este nodo que estan ahora en el arbol. */
    public int hijosVivos() {
        return hijosVivos;
    }

    /** Anota que el hijo generado con la accion indicada se ha podado. */
    public void marcarHijoPodado(int accion) {
        hijosPodados |= 1 << accion;
    }

    /** Mascara con un bit por cada accion cuyo hijo se podo y falta regenerar. */
    public int hijosPodados() {
        return hijosPodados;
    }

    /** True si hay hijos podados pendientes de regenerar. */
    public boolean tieneHijosPendientes() {
        return hijosPodados != 0;
    }

    /** Respalda en el padre el valor de un hijo olvidado (se queda el minimo). */
    public void respaldarMinimo(int v) {
        if (v < minimoOlvidado) {
            minimoOlvidado = v;
        }
    }

    /** Menor valor f de los hijos olvidados, o INFINITO si no hay ninguno. */
    public int minimoOlvidado() {
        return minimoOlvidado;
    }

    /**
     * Prepara la reexpansion: los hijos pendientes se van a regenerar, asi que
     * se limpian la mascara y el respaldo.
     */
    public void reexpandir() {
        hijosPodados = 0;
        minimoOlvidado = INFINITO;
    }

    /** Anota que el nodo ya genero sus sucesores al menos una vez. */
    public void marcarExpandido() {
        expandido = true;
    }

    public boolean expandido() {
        return expandido;
    }

    /** True si el nodo esta expandido y todos sus hijos siguen en el arbol. */
    public boolean completado() {
        return expandido && hijosPodados == 0;
    }

    /** True si su valor es infinito: por debajo no hay solucion alcanzable. */
    public boolean agotado() {
        return valor == INFINITO;
    }

    /** Lo mantiene Frontera: permite consultar la pertenencia en O(1). */
    void fijarEnFrontera(boolean enFrontera) {
        this.enFrontera = enFrontera;
    }

    boolean enFrontera() {
        return enFrontera;
    }

    // -------------------------------------------------------------------------
    // Camino solucion
    // -------------------------------------------------------------------------

    /** Nodos desde la raiz hasta este, ambos incluidos. */
    public ObjectList<Nodo> camino() {
        ObjectArrayList<Nodo> camino = new ObjectArrayList<>(profundidad + 1);
        for (Nodo n = this; n != null; n = n.padre) {
            camino.add(n);
        }
        Collections.reverse(camino);
        return camino;
    }

    /**
     * Una linea por accion del camino, sin la raiz, con el formato de verify:
     * (accion,estado,g), donde g es el coste acumulado hasta ese nodo.
     * Para la raiz devuelve la cadena vacia.
     */
    public String caminoComoTexto() {
        StringBuilder sb = new StringBuilder();
        for (Nodo n : camino()) {
            if (n.esRaiz()) {
                continue;
            }
            if (sb.length() > 0) {
                sb.append('\n');
            }
            sb.append('(').append(Estado.accionComoTexto(n.accion))
                    .append(',').append(n.estado())
                    .append(',').append(n.costoAcumulado)
                    .append(')');
        }
        return sb.toString();
    }

    // -------------------------------------------------------------------------
    // equals, hashCode, toString
    // -------------------------------------------------------------------------

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof Nodo)) {
            return false;
        }
        return bitboard == ((Nodo) o).bitboard;
    }

    @Override
    public int hashCode() {
        return Long.hashCode(bitboard);
    }

    @Override
    public String toString() {
        return "Nodo[" + estado() + ", prof=" + profundidad + ", g=" + costoAcumulado
                + ", valor=" + valor + "]";
    }
}
