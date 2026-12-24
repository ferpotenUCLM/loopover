# Loopover engranado 4×4: búsqueda en espacio de estados

> **▶ Aprende jugando: <https://ferpotenuclm.github.io/loopover/>**
>
> Un curso interactivo de 16 lecciones que empieza moviendo fichas y acaba en
> A*, SMA* y las *Pattern Databases*. No hace falta instalar nada.

Resolución del puzzle **Loopover** 4×4 mediante búsqueda en espacio de estados:
estrategias no informadas (anchura, profundidad, coste uniforme), informadas
(voraz, A*, Weighted A*) y con memoria acotada (SMA*). Las heurísticas incluyen
distancias toroidales y *Pattern Databases* indexadas con el código de Lehmer.

Práctica de laboratorio de **Sistemas Inteligentes** (UCLM): tareas T1
(espacio de estados), T2 (búsqueda) y T3 (búsqueda con información).

## El puzzle

Un tablero 4×4 sin huecos con las fichas `00`–`15`. Sus bordes opuestos están
conectados, así que el tablero es un toro. El objetivo es dejar la ficha `i` en
la casilla `i`:

```
00 01 02 03
04 05 06 07      00010203040506070809101112131415
08 09 10 11      (cada casilla, dos dígitos, por filas)
12 13 14 15
```

### Variante acoplada (engranada)

Este proyecto **no** modela las reglas estándar de Loopover (girar una fila
*o* una columna). Cada una de sus **32 acciones combina un giro de fila y uno
de columna**:

- Acción `<fila><columna><signo>`, por ejemplo `02+` o `21-`.
- Primero gira la fila indicada (`+` derecha, `-` izquierda) y **después**
  la columna indicada (`+` abajo, `-` arriba).
- 4 filas × 4 columnas × 2 signos = 32 acciones, todas de coste 1.

Consecuencias de usar movimientos acoplados:

| | Loopover estándar | Variante acoplada |
|---|---|---|
| Acciones por estado | 16 | 32 |
| Permutación de cada acción | impar (un 4-ciclo) | par (un 7-ciclo: dos 4-ciclos que comparten una casilla) |
| Estados alcanzables | 16! ≈ 2,1·10¹³ | 16!/2 ≈ 1,05·10¹³: exactamente los de permutación par |
| Grafo de estados | no dirigido | **dirigido**: deshacer una acción cuesta 5 |
| Fichas que mueve una acción | 4 | 7 |

El número de estados alcanzables está calculado con Schreier-Sims en
[`experimentos/orden_del_grupo.py`](experimentos/orden_del_grupo.py). El
programa no comprueba la paridad: con un tablero impar busca hasta agotar el
límite o la memoria.

## Requisitos

- JDK 17 o superior
- Maven 3.8 o superior

Dependencias: [picocli](https://picocli.info/) (línea de órdenes),
[Guava](https://github.com/google/guava) (`MinMaxPriorityQueue`),
[fastutil](https://fastutil.di.unimi.it/) (tablas hash de primitivos) y
JUnit 5 (pruebas).

## Compilar

```bash
mvn package
```

Genera `target/loopover.jar` con todas las dependencias y las tres
*Pattern Databases* dentro. La primera vez las tablas se calculan (unos 15 s)
y se guardan en la carpeta `pbd/` para no repetirlo. Para compilar sin las
pruebas: `mvn package -DskipTests`.

## Uso

### `verify`: sucesores y aplicación de acciones

```bash
# Los 32 sucesores (acción,estado,coste), uno por línea
java -jar target/loopover.jar verify -s 00010203040506070809101112131415

# Estado resultante de aplicar una secuencia de acciones
java -jar target/loopover.jar verify -s 00010203040506070809101112131415 -a 02+,21-
```

### `solve`: búsqueda

```bash
java -jar target/loopover.jar solve -s 12000102030506070409101108131415 -e A_ESTRELLA -h PBD_8_L -v
```

Escribe una línea `(acción,estado,g)` por cada paso de la solución y, con `-v`,
las estadísticas (profundidad, nodos expandidos, estados visitados y tiempo).

| Opción | Significado |
|---|---|
| `-s` | Estado inicial (32 dígitos). Obligatorio. |
| `-e` | `ANCHURA`, `PROFUNDIDAD`, `COSTO_UNIFORME`, `VORAZ`, `A_ESTRELLA` (por defecto) o `A_ESTRELLA_ACOTADA`. |
| `-h` | Heurística (tabla siguiente). Por defecto `MANHATTAN`. |
| `-p` | Profundidad máxima. Obligatoria con `PROFUNDIDAD`; 1000 por defecto en el resto. |
| `-m` | Máximo de estados visitados (0 = sin límite). |
| `-c` | Máximo de nodos del árbol para `A_ESTRELLA_ACOTADA` (SMA*). Obligatorio con esa estrategia. |
| `-w` | Peso de Weighted A*: f = g + w·h (1 = A* clásico). |
| `-r` | Máximo de reexpansiones de SMA* (0 = sin límite). |
| `-v` | Muestra estadísticas. |
| `--help` | Ayuda (`-h` es la heurística). |

Ante cualquier error en los parámetros el programa termina con código **1** y
explica el error por la salida de error.

### `pbd`: generar las Pattern Databases

```bash
java -jar target/loopover.jar pbd            # en ./pbd, si no existen
java -jar target/loopover.jar pbd -f -d otra # regenerar en otra carpeta
```

## Estrategias

Todas comparten el mismo bucle: la frontera es un **heap min-max** y el único
criterio de orden es el valor del nodo, con desempate por orden de inserción.

| Estrategia | Valor del nodo | Óptima |
|---|---|---|
| `ANCHURA` | profundidad | sí (coste unitario) |
| `PROFUNDIDAD` | −profundidad | no |
| `COSTO_UNIFORME` | g | sí |
| `VORAZ` | h | no |
| `A_ESTRELLA` | g + w·h | sí, con h admisible y w = 1 |
| `A_ESTRELLA_ACOTADA` | g + w·h, con árbol limitado (SMA*) | con h admisible, w = 1 y memoria suficiente (ver [Experimentos](#experimentos)) |

## Heurísticas

Para cada ficha se mide la distancia de fila y de columna a su casilla meta en
un anillo de 4 posiciones (`min(|a−b|, 4−|a−b|)`). `Σdf` y `Σdc` son las sumas
de esas distancias de fila y de columna.

| `-h` | Definición | Admisible |
|---|---|---|
| `CERO` | 0 | sí |
| `MANHATTAN` | Σdf + Σdc | no |
| `MANHATTAN_ADMISIBLE` | max(⌈Σdf/4⌉, ⌈Σdc/4⌉) | sí |
| `PERMUTACIONES` | máximo de la componente posicional y de los conflictos de orden en filas y columnas | no |
| `PARES_8` | PBD de las fichas pares | sí |
| `IMPARES_8` | PBD de las fichas impares | sí |
| `L_7` | PBD de la primera fila y la primera columna | sí |
| `PBD_8` | max(pares, impares) | sí |
| `PBD_8_L` | max(pares, impares, L) | sí (la más informada) |
| `PBD_8_SUMA` | pares + impares | no |

`MANHATTAN_ADMISIBLE` es admisible porque cada acción mueve 4 fichas una
columna (su fila) y 4 fichas una fila (su columna).

### Pattern Databases

Cada tabla guarda la distancia exacta del subproblema formado por las fichas
de un patrón:

- **Normalización por traslación**: el conjunto de acciones no cambia al
  trasladar el toro, así que se traslada el tablero para que la ficha mínima del
  patrón quede en su casilla. Basta con colocar las otras k−1 fichas en 15
  casillas: P(15,7) = 32 432 400 entradas para 8 fichas y P(15,6) = 3 603 600
  para la L.
- **Localización SWAR**: se hace un XOR con la ficha repetida en los 16 nibbles
  y se detecta el nibble nulo con aritmética de bits.
- **Índice de Lehmer**: el dígito de cada ficha es su casilla menos las
  casillas anteriores ya ocupadas, y los coeficientes son P(14−i, k−2−i).
- **Generación**: búsqueda en anchura desde la meta con las acciones
  **inversas**. Como el grafo es dirigido, así se obtiene la distancia *hasta*
  la meta.

Formato `.dat`: cabecera `uint32` big-endian con el número de entradas y luego
un byte por entrada.

## Resultados de referencia

| Estado | Comando | Profundidad | Expandidos | Tiempo |
|---|---|---|---|---|
| `12000102030506070409101108131415` | A* `MANHATTAN_ADMISIBLE` | 5 | 4 163 | 0,2 s |
| `12000102030506070409101108131415` | A* `PBD_8` | 5 | 27 | < 0,1 s |
| `12000102030506070409101108131415` | SMA* `-c 1000 -h PBD_8` | 5 | 27 | < 0,1 s |
| `01021012130906140507000804110315` | A* `PBD_8_L` | 9 | 127 037 | 6 s |
| `01021012130906140507000804110315` | SMA* `PBD_8_L -c 200000` | 9 | 127 038 | 5 s |
| `15110004070814120305061301090210` | SMA* `PBD_8_L -c 10000000` (`-Xmx6g`) | 10 | 3 963 418 | 5 min |

## Experimentos

Los datos que se citan en la web se pueden repetir. Con el proyecto compilado:

```bash
# 12 configuraciones sobre 20 tableros de cada distancia, de 1 a 9
java -Xmx6g -cp target/loopover.jar experimentos/Experimento.java datos.csv 20 9
python experimentos/resumen.py datos.csv resumen.json

# SMA* con muy poca memoria, comparado con el óptimo
java -cp target/loopover.jar experimentos/MemoriaJusta.java

# Cuántos tableros tienen solución
python experimentos/orden_del_grupo.py
```

Los resultados están en [`docs/datos/`](docs/datos). Mediana de nodos
expandidos por A* según la distancia a la meta, con un límite de 3 millones de
visitados:

| Heurística | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|
| `MANHATTAN_ADMISIBLE` | 30,5 | 202,5 | 2386,5 | 60 877,5 (16 de 20) | no llega |
| `PBD_8_L` | 4 | 5 | 13 | 236 | 5869 |

En las 540 búsquedas de `MemoriaJusta` SMA* no devolvió ninguna solución peor
que la óptima. Cuando la memoria no alcanza, se queda sin respuesta dentro del
límite de reexpansiones.

## La web

La carpeta `docs/` es una web estática, sin dependencias ni peticiones a otros
sitios. Tiene su propio motor del juego en JavaScript, y la página
[Comprobar los cálculos](https://ferpotenuclm.github.io/loopover/pruebas.html)
lo contrasta con los valores del programa Java. Para verla en local:

```bash
python -m http.server 8765 --directory docs
```

## Pruebas

```bash
mvn test
```

53 pruebas JUnit 5, en la carpeta `test/`:

- **Hoja de comprobación del curso**: sumas, componentes y heurísticas, índices
  y dígitos de Lehmer, y valores de las tres PBD para 5 tableros.
- **Admisibilidad exhaustiva**: se calculan las distancias exactas de todos los
  estados (más de 500 000) a 4 acciones o menos de la meta. Ninguna heurística
  admisible las sobreestima.
- **Optimalidad**: anchura, coste uniforme, A* y SMA* obtienen la distancia
  exacta. Voraz y profundidad devuelven caminos válidos.
- **Propiedades del modelo**: paridad de las acciones, 32 sucesores distintos y
  acciones inversas.
- **Frontera**: orden, desempate y la raíz nunca se poda.
- **Pattern Databases**: localización SWAR, traslación, formato `.dat` y
  rechazo de cabeceras incorrectas o ficheros truncados.
- **Línea de órdenes**: código 0 si todo va bien y 1 ante cualquier error.

## Estructura

```
pom.xml
src/            código de la aplicación (paquete por defecto)
  Estado.java           estado como bitboard y acciones acopladas
  Sucesor.java          (acción, estado, coste)
  Nodo.java             nodo del árbol de búsqueda (+ contabilidad de SMA*)
  Frontera.java         heap min-max (Guava)
  Visitados.java        tabla hash estado → mejor g (fastutil)
  Busqueda.java         estrategias y bucle acotado de SMA*
  Heuristicas.java      heurísticas toroidales
  PBD.java              Pattern Database: SWAR, Lehmer, carga y generación
  HeuristicasPBD.java   combinaciones de PBD
  LoopoverApp.java, ComandoVerificar.java, ComandoBusqueda.java, ComandoGenerarPBD.java
test/           pruebas JUnit 5
experimentos/   programas que generan los datos
docs/           web interactiva (GitHub Pages)
```
