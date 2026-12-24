import java.util.concurrent.Callable;
import picocli.CommandLine;
import picocli.CommandLine.Command;
import picocli.CommandLine.Option;

@Command(
        name = "loopover",
        description = "Resuelve el puzzle Loopover mediante búsqueda en espacio de estado con movimientos encadenados.",
        mixinStandardHelpOptions = true,
        version = "loopover 0.3.0",
        subcommands = {ComandoVerificar.class, ComandoBusqueda.class, ComandoGenerarPBD.class}
)
public class LoopoverApp implements Callable<Integer> {

    @Option(names = {"-v", "--verbose"}, description = "Muestra información detallada durante la búsqueda.")
    private boolean verbose;

    @Override
    public Integer call() {
        // Sin subcomando: se muestra la ayuda con los comandos disponibles.
        new CommandLine(this).usage(System.out);
        if (verbose) {
            System.out.println("Modo verbose activado.");
        }
        return CommandLine.ExitCode.OK;
    }

    /** Codigo de salida ante cualquier error en los parametros de entrada. */
    static final int ERROR_PARAMETROS = 1;

    public static void main(String[] args) {
        System.exit(ejecutar(args));
    }

    /**
     * Ejecuta la linea de ordenes. Un parametro invalido (opcion desconocida,
     * valor de enumerado que no existe, numero mal escrito...) devuelve 1 y
     * explica el error en stderr, como pide el enunciado; picocli devolveria 2.
     */
    static int ejecutar(String... args) {
        CommandLine cli = new CommandLine(new LoopoverApp());
        cli.setParameterExceptionHandler((ex, argumentos) -> {
            CommandLine cmd = ex.getCommandLine();
            cmd.getErr().println("Error en los parametros: " + ex.getMessage());
            cmd.usage(cmd.getErr());
            return ERROR_PARAMETROS;
        });
        return cli.execute(args);
    }
}
