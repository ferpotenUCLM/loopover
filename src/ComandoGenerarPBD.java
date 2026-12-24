import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.Callable;

import picocli.CommandLine;
import picocli.CommandLine.Command;
import picocli.CommandLine.Option;

/**
 * Genera las tres Pattern Databases (pares, impares y L) en un directorio.
 * Las tablas no se versionan: se generan una vez (unos segundos o minutos) y
 * se cachean. Maven ejecuta este mismo generador antes de empaquetar para que
 * el jar las lleve dentro.
 */
@Command(
        name = "pbd",
        description = "Genera las Pattern Databases (pdb8.dat, pdb8_impares.dat y pdb7_L.dat).",
        mixinStandardHelpOptions = true
)
public class ComandoGenerarPBD implements Callable<Integer> {

    @Option(names = {"-d", "--directorio"},
            description = "Directorio de salida. Por defecto: " + PBD.DIRECTORIO_CACHE)
    private String directorio = PBD.DIRECTORIO_CACHE;

    @Option(names = {"-f", "--forzar"}, description = "Regenera aunque los ficheros ya existan.")
    private boolean forzar;

    @Option(names = {"-c", "--copiar-a"},
            description = "Directorio adicional al que copiar las tablas (lo usa Maven: target/classes).")
    private String copiarA;

    @Override
    public Integer call() {
        try {
            Path dir = Paths.get(directorio);
            generar(dir, HeuristicasPBD.RECURSO_PARES, PBD.piezasCadaDos(0));
            generar(dir, HeuristicasPBD.RECURSO_IMPARES, PBD.piezasCadaDos(1));
            generar(dir, HeuristicasPBD.RECURSO_L, HeuristicasPBD.PIEZAS_L);
            if (copiarA != null) {
                Path destino = Paths.get(copiarA);
                Files.createDirectories(destino);
                for (String r : new String[] {HeuristicasPBD.RECURSO_PARES,
                        HeuristicasPBD.RECURSO_IMPARES, HeuristicasPBD.RECURSO_L}) {
                    String nombre = r.substring(1);
                    Files.copy(dir.resolve(nombre), destino.resolve(nombre),
                            java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                }
            }
            return CommandLine.ExitCode.OK;
        } catch (Exception e) {
            System.err.println("Error generando las PBD: " + e.getMessage());
            return 1;
        }
    }

    private void generar(Path dir, String recurso, int[] piezas) throws java.io.IOException {
        Path fichero = dir.resolve(recurso.substring(1));
        if (!forzar && Files.isRegularFile(fichero)) {
            PBD.desdeFichero(fichero, piezas); // valida cabecera y tamano
            System.out.println(fichero + ": ya existe");
            return;
        }
        long inicio = System.nanoTime();
        PBD pbd = PBD.generar(piezas);
        pbd.guardar(fichero);
        System.out.println(fichero + ": " + pbd.tamanno() + " entradas, maximo " + pbd.maximo()
                + ", " + (System.nanoTime() - inicio) / 1_000_000 + " ms");
    }

    /** Punto de entrada para Maven (exec:java): args = directorio [copiarA]. */
    public static void main(String[] args) {
        String[] argumentos = (args.length >= 2)
                ? new String[] {"-d", args[0], "-c", args[1]}
                : (args.length == 1 ? new String[] {"-d", args[0]} : new String[0]);
        int codigo = new CommandLine(new ComandoGenerarPBD()).execute(argumentos);
        if (codigo != 0) {
            System.exit(codigo);
        }
    }
}
