import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.stream.IntStream;

/**
 * Pattern Database (PBD) de un patron de k piezas.
 *
 * Abstraccion: solo importan las casillas que ocupan las piezas del patron; el
 * resto de fichas son indistinguibles. Ademas, como el conjunto de las 32
 * acciones acopladas es invariante por traslacion del toro (trasladar el
 * tablero (df, dc) convierte la accion (f, c, s) en (f+df, c+dc, s)), dos
 * patrones que se diferencian en una traslacion estan a la misma distancia de
 * "alguna traslacion de la meta". Se normaliza trasladando el tablero para que
 * la pieza minima del patron quede en su casilla meta, y solo hay que guardar
 * las k-1 piezas restantes sobre las 15 casillas libres: P(15, k-1) entradas.
 *
 *   8 piezas: P(15, 7) = 32 432 400 entradas (pares 0,2,..,14 o impares 1,3,..,15)
 *   7 piezas: P(15, 6) =  3 603 600 entradas (patron L: 0,1,2,3,4,8,12)
 *
 * Cada entrada (1 byte) es la distancia minima, con las acciones acopladas,
 * desde ese patron normalizado hasta la meta normalizada. Como la meta real es
 * una de las traslaciones de la meta, el valor es una cota inferior del coste
 * real: la heuristica es admisible (y consistente).
 *
 * Indice: codigo de Lehmer de las k-1 piezas. El digito de la pieza i es su
 * casilla menos cuantas casillas anteriores a ella estan ya ocupadas (por la
 * pieza fija o por piezas anteriores de la lista); el coeficiente del digito i
 * es P(14 - i, k - 2 - i).
 *
 * Formato del fichero .dat: cabecera uint32 con el numero de entradas,
 * seguida de las entradas (un byte cada una). Se escribe en big-endian y se
 * acepta tambien una cabecera little-endian al leer.
 */
public final class PBD {

    /** Entradas de una PBD de 8 piezas: P(15, 7). */
    public static final int TAMANNO = 32_432_400;

    /** Directorio donde se cachean las tablas generadas si no estan en el classpath. */
    public static final String DIRECTORIO_CACHE = "pbd";

    private static final int LADO = Estado.LADO;
    private static final int NUM_CASILLAS = Estado.NUM_CASILLAS;
    private static final byte SIN_VISITAR = (byte) 0xFF;

    private static final long UNOS = 0x1111_1111_1111_1111L;
    private static final long SIETES = 0x7777_7777_7777_7777L;
    private static final long CARRIL_BAJO = 0x0001_0001_0001_0001L;

    private final int[] piezas;   // piezas[0] es la minima: la que queda fija
    private final int[] coefs;    // coeficientes de Lehmer de piezas[1..k-1]
    private final int tamanno;
    private final byte[] datos;

    // -------------------------------------------------------------------------
    // Construccion
    // -------------------------------------------------------------------------

    /** Constructor privado: valida que la tabla tiene P(15, k-1) entradas. */
    private PBD(int[] piezas, byte[] datos, long cabecera) {
        this.piezas = validarPiezas(piezas);
        this.coefs = coeficientes(this.piezas.length);
        this.tamanno = tamannoPara(this.piezas.length);
        if (cabecera != tamanno) {
            throw new IllegalArgumentException("La cabecera indica " + cabecera
                    + " entradas, pero un patron de " + this.piezas.length
                    + " piezas necesita P(15," + (this.piezas.length - 1) + ") = " + tamanno);
        }
        if (datos.length != tamanno) {
            throw new IllegalArgumentException("La tabla tiene " + datos.length
                    + " entradas y deberia tener " + tamanno);
        }
        this.datos = datos;
    }

    /**
     * Carga la tabla del patron "cada dos piezas" que empieza en minimo
     * (0 = pares 0,2,..,14; 1 = impares 1,3,..,15).
     */
    public static PBD desdeRecurso(String nombreRecurso, int minimo) throws IOException {
        return desdeRecurso(nombreRecurso, piezasCadaDos(minimo));
    }

    /**
     * Carga la tabla de un patron cualquiera. Busca, por este orden:
     * el recurso en el classpath (dentro del jar), el fichero en el directorio
     * de cache "pbd/" y, si no existe, la genera y la guarda en la cache.
     */
    public static PBD desdeRecurso(String nombreRecurso, int[] piezas) throws IOException {
        String nombre = nombreRecurso.startsWith("/") ? nombreRecurso : "/" + nombreRecurso;
        try (InputStream in = PBD.class.getResourceAsStream(nombre)) {
            if (in != null) {
                return leer(in, piezas);
            }
        }
        Path cache = Paths.get(DIRECTORIO_CACHE, nombre.substring(1));
        if (Files.isRegularFile(cache)) {
            return desdeFichero(cache, piezas);
        }
        System.err.println("Generando la PBD " + nombre.substring(1) + " (" + Arrays.toString(piezas)
                + "); se guarda en " + cache + " para las siguientes ejecuciones...");
        PBD pbd = generar(piezas);
        try {
            pbd.guardar(cache);
        } catch (IOException e) {
            System.err.println("Aviso: no se pudo guardar " + cache + ": " + e.getMessage());
        }
        return pbd;
    }

    /** Carga la tabla desde un fichero .dat. */
    public static PBD desdeFichero(Path fichero, int[] piezas) throws IOException {
        try (InputStream in = Files.newInputStream(fichero)) {
            return leer(in, piezas);
        }
    }

    /** Lee cabecera y datos de un flujo con el formato .dat. */
    public static PBD leer(InputStream entrada, int[] piezas) throws IOException {
        DataInputStream in = new DataInputStream(new BufferedInputStream(entrada, 1 << 16));
        int leida = in.readInt();
        int esperado = tamannoPara(validarPiezas(piezas).length);
        long cabecera = Integer.toUnsignedLong(leida);
        if (cabecera != esperado && Integer.reverseBytes(leida) == esperado) {
            cabecera = esperado; // tabla escrita en little-endian: se acepta igual
        }
        if (cabecera != esperado) {
            throw new IOException("Cabecera incorrecta: " + cabecera + " (se esperaba " + esperado + ")");
        }
        byte[] datos = new byte[esperado];
        try {
            in.readFully(datos);
        } catch (EOFException e) {
            throw new IOException("El fichero esta truncado: faltan entradas", e);
        }
        return new PBD(piezas, datos, cabecera);
    }

    /** Escribe la tabla en formato .dat (crea los directorios que falten). */
    public void guardar(Path fichero) throws IOException {
        Path padre = fichero.toAbsolutePath().getParent();
        if (padre != null) {
            Files.createDirectories(padre);
        }
        Path temporal = fichero.resolveSibling(fichero.getFileName() + ".tmp");
        try (OutputStream os = Files.newOutputStream(temporal);
             DataOutputStream out = new DataOutputStream(new BufferedOutputStream(os, 1 << 16))) {
            out.writeInt(tamanno);
            out.write(datos);
        }
        Files.move(temporal, fichero, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    }

    // -------------------------------------------------------------------------
    // Metadatos
    // -------------------------------------------------------------------------

    /** Numero de entradas de la tabla: P(15, k-1). */
    public int tamanno() {
        return tamanno;
    }

    /** Piezas del patron, la minima (fija) primero. */
    public int[] piezas() {
        return piezas.clone();
    }

    /** Coeficientes de Lehmer de las piezas no fijas. */
    public int[] coeficientes() {
        return coefs.clone();
    }

    /** Valor maximo almacenado en la tabla (la mayor distancia del patron). */
    public int maximo() {
        int max = 0;
        for (byte b : datos) {
            max = Math.max(max, b & 0xFF);
        }
        return max;
    }

    // -------------------------------------------------------------------------
    // Consulta
    // -------------------------------------------------------------------------

    public int valor(Estado estado) {
        return valor(estado.bitboard());
    }

    /** normalizar -> calcularIndice -> datos[indice] & 0xFF. */
    public int valor(long tablero) {
        return datos[calcularIndice(normalizar(tablero))] & 0xFF;
    }

    /**
     * Traslada el tablero en el toro para que la pieza minima del patron quede
     * en su casilla meta. Bajar df filas es rotar el long 16*df bits; mover
     * dc columnas a la derecha es rotar cada carril de 16 bits 4*dc bits.
     */
    public long normalizar(long tablero) {
        int minima = piezas[0];
        int casilla = localizarPieza(tablero, minima);
        int df = (minima / LADO - casilla / LADO) & (LADO - 1);
        int dc = (minima % LADO - casilla % LADO) & (LADO - 1);
        return trasladar(tablero, df, dc);
    }

    /** Traslada todo el tablero df filas hacia abajo y dc columnas a la derecha. */
    static long trasladar(long tablero, int df, int dc) {
        long t = Long.rotateLeft(tablero, 16 * df);
        if (dc != 0) {
            int bits = 4 * dc;
            long bajo = ((1L << bits) - 1) * CARRIL_BAJO;  // bits [0, 4dc) de cada carril
            long alto = ~bajo;
            t = ((t << bits) & alto) | ((t >>> (16 - bits)) & bajo);
        }
        return t;
    }

    /**
     * Casilla donde esta la pieza, por SWAR: al hacer XOR con la pieza repetida
     * en los 16 nibbles, el nibble de esa casilla queda a cero. La deteccion
     * exacta de nibble cero (sin falsos positivos por acarreo) es
     *   y = ~(((x & 0x7..7) + 0x7..7) | x | 0x7..7)
     * que deja el bit alto encendido solo en los nibbles nulos.
     */
    public static int localizarPieza(long tablero, int pieza) {
        long x = tablero ^ (pieza * UNOS);
        long y = ~(((x & SIETES) + SIETES) | x | SIETES);
        return Long.numberOfTrailingZeros(y) >>> 2;
    }

    /** Codigo de Lehmer de las piezas no fijas de un tablero ya normalizado. */
    public int calcularIndice(long normalizado) {
        int ocupadas = 1 << piezas[0];
        int indice = 0;
        for (int i = 1; i < piezas.length; i++) {
            int casilla = localizarPieza(normalizado, piezas[i]);
            int digito = casilla - Integer.bitCount(ocupadas & ((1 << casilla) - 1));
            indice += digito * coefs[i - 1];
            ocupadas |= 1 << casilla;
        }
        return indice;
    }

    /** Digitos de Lehmer (uno por pieza no fija) de un tablero cualquiera. */
    public int[] digitosLehmer(long tablero) {
        long normalizado = normalizar(tablero);
        int[] digitos = new int[piezas.length - 1];
        int ocupadas = 1 << piezas[0];
        for (int i = 1; i < piezas.length; i++) {
            int casilla = localizarPieza(normalizado, piezas[i]);
            digitos[i - 1] = casilla - Integer.bitCount(ocupadas & ((1 << casilla) - 1));
            ocupadas |= 1 << casilla;
        }
        return digitos;
    }

    // -------------------------------------------------------------------------
    // Generacion (busqueda en anchura hacia atras desde la meta)
    // -------------------------------------------------------------------------

    /**
     * Genera la tabla por busqueda en anchura por niveles desde la meta. Las
     * acciones acopladas no son simetricas (la inversa de "fila y luego columna"
     * es "columna y luego fila", que no es ninguna de las 32 acciones), asi que
     * para obtener la distancia HASTA la meta se recorre el grafo hacia atras:
     * los predecesores de t son a^-1(t) para cada accion a.
     */
    public static PBD generar(int[] piezas) {
        int[] p = validarPiezas(piezas);
        int k = p.length;
        int n = tamannoPara(k);
        int[] coefs = coeficientes(k);
        int[][] inversa = tablaMovimientosInversos();
        int[][] traslacion = tablaTraslaciones(p[0]);

        byte[] datos = new byte[n];
        Arrays.fill(datos, SIN_VISITAR);
        int[] meta = new int[k];
        for (int i = 0; i < k; i++) {
            meta[i] = p[i];
        }
        datos[codificar(meta, p[0], coefs)] = 0;

        final int trozo = 1 << 16;
        final int trozos = (n + trozo - 1) / trozo;
        for (int nivel = 0; nivel < 254; nivel++) {
            final byte actual = (byte) nivel;
            final byte siguiente = (byte) (nivel + 1);
            long nuevos = IntStream.range(0, trozos).parallel().mapToLong(t -> {
                int[] pos = new int[k];
                int[] mov = new int[k];
                long cuenta = 0;
                int fin = Math.min(n, (t + 1) * trozo);
                for (int indice = t * trozo; indice < fin; indice++) {
                    if (datos[indice] != actual) {
                        continue;
                    }
                    decodificar(indice, p[0], coefs, pos);
                    for (int[] accion : inversa) {
                        for (int i = 0; i < k; i++) {
                            mov[i] = accion[pos[i]];
                        }
                        int[] tras = traslacion[mov[0]];
                        for (int i = 0; i < k; i++) {
                            mov[i] = tras[mov[i]];
                        }
                        int vecino = codificar(mov, p[0], coefs);
                        if (datos[vecino] == SIN_VISITAR) {
                            datos[vecino] = siguiente; // escrituras concurrentes del mismo valor
                            cuenta++;
                        }
                    }
                }
                return cuenta;
            }).sum();
            if (nuevos == 0) {
                break;
            }
        }
        return new PBD(p, datos, n);
    }

    /** Lehmer de un vector de casillas (pos[0] es la casilla de la pieza fija). */
    private static int codificar(int[] pos, int casillaFija, int[] coefs) {
        int ocupadas = 1 << casillaFija;
        int indice = 0;
        for (int i = 1; i < pos.length; i++) {
            int casilla = pos[i];
            indice += (casilla - Integer.bitCount(ocupadas & ((1 << casilla) - 1))) * coefs[i - 1];
            ocupadas |= 1 << casilla;
        }
        return indice;
    }

    /** Inversa de codificar: reconstruye las casillas a partir del indice. */
    private static void decodificar(int indice, int casillaFija, int[] coefs, int[] pos) {
        int ocupadas = 1 << casillaFija;
        pos[0] = casillaFija;
        for (int i = 1; i < pos.length; i++) {
            int digito = indice / coefs[i - 1];
            indice -= digito * coefs[i - 1];
            int libres = ~ocupadas & 0xFFFF;
            for (int d = 0; d < digito; d++) {
                libres &= libres - 1; // quita la libre mas baja
            }
            int casilla = Integer.numberOfTrailingZeros(libres);
            pos[i] = casilla;
            ocupadas |= 1 << casilla;
        }
    }

    /**
     * Para cada accion, a que casilla va a parar lo que haya en cada casilla
     * al aplicar la accion INVERSA: deshacer el giro de columna y despues el
     * de fila.
     */
    static int[][] tablaMovimientosInversos() {
        int[][] tabla = new int[Estado.NUM_ACCIONES][NUM_CASILLAS];
        for (int a = 0; a < Estado.NUM_ACCIONES; a++) {
            int accion = Estado.ACCIONES[a];
            int filaAccion = accion & 3;
            int columnaAccion = (accion >>> 2) & 3;
            int paso = (accion & 0b10000) != 0 ? 1 : -1;
            for (int casilla = 0; casilla < NUM_CASILLAS; casilla++) {
                int f = casilla / LADO;
                int c = casilla % LADO;
                if (c == columnaAccion) {
                    f = (f - paso) & (LADO - 1);
                }
                if (f == filaAccion) {
                    c = (c - paso) & (LADO - 1);
                }
                tabla[a][casilla] = f * LADO + c;
            }
        }
        return tabla;
    }

    /** traslacion[c][x]: casilla de x tras trasladar para llevar c a casillaFija. */
    private static int[][] tablaTraslaciones(int casillaFija) {
        int[][] tabla = new int[NUM_CASILLAS][NUM_CASILLAS];
        for (int c = 0; c < NUM_CASILLAS; c++) {
            int df = (casillaFija / LADO - c / LADO) & (LADO - 1);
            int dc = (casillaFija % LADO - c % LADO) & (LADO - 1);
            for (int x = 0; x < NUM_CASILLAS; x++) {
                int f = (x / LADO + df) & (LADO - 1);
                int col = (x % LADO + dc) & (LADO - 1);
                tabla[c][x] = f * LADO + col;
            }
        }
        return tabla;
    }

    // -------------------------------------------------------------------------
    // Utilidades
    // -------------------------------------------------------------------------

    /** minimo, minimo+2, ..., 8 piezas: el patron "cada dos piezas". */
    public static int[] piezasCadaDos(int minimo) {
        if (minimo < 0 || minimo > 1) {
            throw new IllegalArgumentException("El minimo de un patron cada dos piezas es 0 o 1: " + minimo);
        }
        int[] piezas = new int[NUM_CASILLAS / 2];
        for (int i = 0; i < piezas.length; i++) {
            piezas[i] = minimo + 2 * i;
        }
        return piezas;
    }

    /** P(15, k-1): numero de colocaciones de k-1 piezas en 15 casillas. */
    public static int tamannoPara(int k) {
        long producto = 1;
        for (int i = 0; i < k - 1; i++) {
            producto *= (NUM_CASILLAS - 1 - i);
        }
        if (producto > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Patron demasiado grande: " + k + " piezas");
        }
        return (int) producto;
    }

    /** coefs[i] = P(14 - i, k - 2 - i). */
    static int[] coeficientes(int k) {
        int[] coefs = new int[k - 1];
        for (int i = 0; i < k - 1; i++) {
            int coef = 1;
            for (int m = 0; m < k - 2 - i; m++) {
                coef *= (NUM_CASILLAS - 2 - i - m);
            }
            coefs[i] = coef;
        }
        return coefs;
    }

    /** Copia ordenada y validada de la lista de piezas. */
    private static int[] validarPiezas(int[] piezas) {
        if (piezas == null || piezas.length < 2 || piezas.length > 9) {
            throw new IllegalArgumentException("Un patron necesita entre 2 y 9 piezas");
        }
        int[] copia = piezas.clone();
        Arrays.sort(copia);
        for (int i = 0; i < copia.length; i++) {
            if (copia[i] < 0 || copia[i] >= NUM_CASILLAS) {
                throw new IllegalArgumentException("Pieza fuera de rango: " + copia[i]);
            }
            if (i > 0 && copia[i] == copia[i - 1]) {
                throw new IllegalArgumentException("Pieza repetida en el patron: " + copia[i]);
            }
        }
        return copia;
    }
}
