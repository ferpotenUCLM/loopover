import java.io.IOException;
import java.io.UncheckedIOException;

/** Carga perezosa y compartida de las tres PBD para todas las pruebas. */
final class Tablas {

    private static HeuristicasPBD instancia;

    private Tablas() {}

    static synchronized HeuristicasPBD pbd() {
        if (instancia == null) {
            try {
                instancia = new HeuristicasPBD();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
        return instancia;
    }
}
