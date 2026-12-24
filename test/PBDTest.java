import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Random;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Formato .dat, SWAR, traslacion y generacion de PBD pequenas. */
class PBDTest {

    private static final int[] PATRON = {5, 6, 9}; // 3 piezas: P(15,2) = 210 entradas

    @Test
    void localizarPiezaPorSwar() {
        Random r = new Random(1);
        for (int prueba = 0; prueba < 200; prueba++) {
            Estado e = EstadoTest.aleatorio(r, 25);
            for (int casilla = 0; casilla < 16; casilla++) {
                assertEquals(casilla, PBD.localizarPieza(e.bitboard(), e.ficha(casilla)));
            }
        }
    }

    @Test
    void trasladarMueveTodoElToro() {
        Estado e = new Estado("12010203080510150413060009071411");
        for (int df = 0; df < 4; df++) {
            for (int dc = 0; dc < 4; dc++) {
                long t = PBD.trasladar(e.bitboard(), df, dc);
                Estado tr = new Estado(t);
                for (int f = 0; f < 4; f++) {
                    for (int c = 0; c < 4; c++) {
                        assertEquals(e.ficha(f, c), tr.ficha((f + df) % 4, (c + dc) % 4));
                    }
                }
            }
        }
    }

    /** El valor de la PBD no cambia al trasladar el tablero en el toro. */
    @Test
    void invarianteATraslaciones() {
        HeuristicasPBD h = Tablas.pbd();
        Random r = new Random(5);
        for (int prueba = 0; prueba < 200; prueba++) {
            long b = EstadoTest.aleatorio(r, 30).bitboard();
            for (int df = 0; df < 4; df++) {
                for (int dc = 0; dc < 4; dc++) {
                    long t = PBD.trasladar(b, df, dc);
                    assertEquals(h.valorPares(b), h.valorPares(t));
                    assertEquals(h.valorL(b), h.valorL(t));
                }
            }
        }
    }

    @Test
    void guardarYLeer(@TempDir Path dir) throws IOException {
        PBD pbd = PBD.generar(PATRON);
        assertEquals(210, pbd.tamanno());
        Path f = dir.resolve("p.dat");
        pbd.guardar(f);
        assertEquals(4 + 210, Files.size(f));
        PBD leida = PBD.desdeFichero(f, PATRON);
        Random r = new Random(9);
        for (int i = 0; i < 300; i++) {
            long b = EstadoTest.aleatorio(r, 20).bitboard();
            assertEquals(pbd.valor(b), leida.valor(b));
        }
    }

    @Test
    void cabeceraLittleEndianSeAcepta() throws IOException {
        byte[] datos = new byte[210];
        ByteBuffer buf = ByteBuffer.allocate(4 + 210).order(ByteOrder.LITTLE_ENDIAN);
        buf.putInt(210).put(datos);
        PBD pbd = PBD.leer(new ByteArrayInputStream(buf.array()), PATRON);
        assertEquals(210, pbd.tamanno());
    }

    @Test
    void cabeceraIncorrectaOTruncadaSeRechaza() {
        ByteBuffer mala = ByteBuffer.allocate(4 + 210).putInt(211);
        assertThrows(IOException.class,
                () -> PBD.leer(new ByteArrayInputStream(mala.array()), PATRON));
        ByteBuffer corta = ByteBuffer.allocate(4 + 100).putInt(210);
        assertThrows(IOException.class,
                () -> PBD.leer(new ByteArrayInputStream(corta.array()), PATRON));
        // un fichero de 8 piezas no vale para un patron de 7
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        bytes.writeBytes(ByteBuffer.allocate(4).putInt(PBD.TAMANNO).array());
        assertThrows(IOException.class,
                () -> PBD.leer(new ByteArrayInputStream(bytes.toByteArray()), HeuristicasPBD.PIEZAS_L));
    }

    @Test
    void patronesInvalidos() {
        assertThrows(IllegalArgumentException.class, () -> PBD.generar(new int[] {1}));
        assertThrows(IllegalArgumentException.class, () -> PBD.generar(new int[] {1, 1, 2}));
        assertThrows(IllegalArgumentException.class, () -> PBD.generar(new int[] {1, 16}));
        assertThrows(IllegalArgumentException.class, () -> PBD.piezasCadaDos(2));
    }

    @Test
    void maximosDeLasTablas() {
        assertEquals(7, Tablas.pbd().pares().maximo());
        assertEquals(7, Tablas.pbd().impares().maximo());
        assertEquals(6, Tablas.pbd().l().maximo());
    }
}
