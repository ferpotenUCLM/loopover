import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Codigos de salida: 0 si todo va bien, 1 ante cualquier error de entrada. */
class LineaDeOrdenesTest {

    private static final String R = EstadoTest.RESUELTO;
    private static final String S = "12000102030506070409101108131415";

    private PrintStream salida;
    private PrintStream error;

    /** Captura stdout y stderr: los mensajes esperados no ensucian la salida de Maven. */
    @BeforeEach
    void capturar() {
        salida = System.out;
        error = System.err;
        System.setOut(new PrintStream(new ByteArrayOutputStream(), true));
        System.setErr(new PrintStream(new ByteArrayOutputStream(), true));
    }

    @AfterEach
    void restaurar() {
        System.setOut(salida);
        System.setErr(error);
    }

    @Test
    void verifyCorrecto() {
        assertEquals(0, LoopoverApp.ejecutar("verify", "-s", R));
        assertEquals(0, LoopoverApp.ejecutar("verify", "-s", R, "-a", "02+,21-"));
    }

    @Test
    void verifyErrores() {
        assertEquals(1, LoopoverApp.ejecutar("verify", "-s", "0001"));
        assertEquals(1, LoopoverApp.ejecutar("verify", "-s", R, "-a", "44+"));
        assertEquals(1, LoopoverApp.ejecutar("verify"));
        assertEquals(1, LoopoverApp.ejecutar("verify", "-s", R, "--desconocida"));
    }

    @Test
    void solveCorrecto() {
        assertEquals(0, LoopoverApp.ejecutar("solve", "-s", S, "-e", "A_ESTRELLA", "-h", "PBD_8", "-v"));
        assertEquals(0, LoopoverApp.ejecutar("solve", "-s", S, "-e", "VORAZ", "-h", "MANHATTAN"));
        assertEquals(0, LoopoverApp.ejecutar("solve", "-s", S, "-e", "A_ESTRELLA_ACOTADA",
                "-c", "1000", "-h", "PBD_8", "-v"));
        assertEquals(0, LoopoverApp.ejecutar("solve", "-s", R));
    }

    @Test
    void solveErrores() {
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-e", "NADA"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-h", "NADA"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-e", "PROFUNDIDAD"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-e", "A_ESTRELLA_ACOTADA"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-p", "-3"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-w", "0.5"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-e", "ANCHURA", "-m", "1000"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", S, "-p", "x"));
        assertEquals(1, LoopoverApp.ejecutar("solve", "-s", "abc"));
    }
}
