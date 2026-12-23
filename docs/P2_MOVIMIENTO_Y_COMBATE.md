# P2 · Sensación de movimiento y combate

> **P2.1 cambió los controles:** el Vigía mira al cursor, desaparece el objetivo fijado y la guardia es F. Lo demás sigue vigente. Ver [`P2.1_APUNTADO_Y_HUD.md`](P2.1_APUNTADO_Y_HUD.md).

Iteración sobre el Combat Lab (base `c8bc06e`). Las reglas viven en `src/entities/Player.ts` y los valores en `src/data/`. Aquí están el diagnóstico, las reglas, las medidas y lo que se aparta del GDD.

## Diagnóstico de la versión anterior

Medido en `c8bc06e` con la simulación headless (pulsaciones probadas cada 5 ms salvo indicación).

| Problema | Evidencia |
|---|---|
| Movimiento sin peso | 0 → 180 px/s y parada en un solo paso de 5 ms. Shift no hacía nada: no se podía correr. |
| Se perdían pulsaciones | Buffer de 100 ms y ataques sin ventanas de cancelación. Dos ligeros solo encadenaban si la segunda pulsación llegaba a ≥350 ms (probado cada 50 ms). Solo el 18 % de los instantes de pulsación convertía ligero → esquiva (10 % desde el fuerte). La guardia tardaba 260 ms tras un ligero. |
| Esquiva poco útil | 96 px en 485 ms (198 px/s, casi caminar). Invulnerable solo los primeros 120 ms: había que pulsar encima del golpe. Sin dirección, iba hacia atrás y alejaba del castigo. |
| Aliento lento | Barra llena 6,3 s después de agotarse. |
| Golpes sin impacto | Sin paso al atacar ni retroceso; los tres ligeros del combo se veían iguales. |

## Controles

En P2 cambiaron respecto a P1: **Shift** corre y **Tab** fijaba objetivo (antes F). La tabla actual está en [`COMBAT_LAB.md`](COMBAT_LAB.md).

## Reglas

### Movimiento

- Caminar: 180 px/s. Acelera a 1800 px/s² (~100 ms) y frena a 2600 px/s² (~70 ms). Girar o invertir usa el freno.
- Correr (Shift + WASD): ×1,45 = 261 px/s.
  - Hace falta ≥18 de Aliento para empezar; gasta 18/s y mientras tanto no regenera.
  - Al agotarse se deja de correr, sale «Sin Aliento» y hay que soltar Shift antes de volver a correr.
  - Se mira hacia donde se corre.
  - No se puede atacar ni usar el Tañido (sale «Suelta Shift para atacar»; si se suelta Shift dentro del buffer, el ataque sale). Sí se puede rodar, guardar, beber e interactuar.
- En guardia se camina al 40 %.
- El ciclo de piernas avanza con la distancia recorrida, así los pies no patinan al acelerar o frenar.

### Aliento

100 máximo, 25/s tras 0,8 s sin gastar. Costes sin cambios: ligero 14, fuerte 30, esquiva 24, parry 8.

### Buffer de entrada

- 120 ms y una sola acción: la última pulsación sustituye a la anterior. No se apilan.
- Se congela durante el hitstop.
- La esquiva recuerda la dirección mantenida al pulsar, por si se suelta antes de ejecutarse.

### Ataques y cancelaciones

No hay cancelación universal: la preparación y la ventana activa no se cortan nunca. En la recuperación solo se corta en estas ventanas (ms desde que empieza el ataque):

| Ataque | Total | Encadenar | Esquiva | Guardia | Movimiento | Paso | Empuje |
|---|---|---|---|---|---|---|---|
| Ligero 1 y 2 | 520 | 330 | 340 | 360 | 420 | 10 / 12 px | 6 px |
| Ligero 3 | 520 | — | 380 | 400 | 460 | 16 px | 10 px |
| Fuerte | 970 | — | 720 | 750 | 840 | 22 px | 18 px |

- Daño, preparación, ventana activa, recuperación, alcance, arco y Temple son los del GDD.
- «Encadenar»: ligero → ligero (hasta 3) o ligero → fuerte.
- «Esquiva» y «Guardia» necesitan la pulsación (o F mantenida para la guardia); «Movimiento» basta con mantener WASD.
- El paso empieza 60 ms antes del impacto. Solo se conserva la inercia hacia delante: atacar mientras te mueves de lado no resbala.

### Esquiva (rodamiento)

- 420 ms rodando + 80 ms de recuperación (al 50 % de velocidad). Recorre 140 px, frenando hacia el final sin parón seco.
- Invulnerable de 80 a 280 ms: los primeros 80 ms se puede recibir el golpe.
- Dirección: la mantenida (o la del momento de pulsar); sin dirección, hacia delante (desde P2.1, hacia el cursor).
- Al terminar de rodar (420 ms) ya se puede atacar o guardar; otra esquiva, solo al acabar la recuperación (500 ms).
- Esquiva perfecta: la ventana de castigo (+10 Eco, GDD §7) se abre al salir de la esquiva, también si se sale atacando.

### Guardia y parry

- Parry: 100 ms al pulsar F. Si acierta, pasas a guardia libre al instante para castigar y el Custodio retrocede 10 px. Si falla, el siguiente parry se rearma en 300 ms.
- Bloqueo: te empuja el 35 % del golpe (≈8 px el corte, ≈11 px la estocada) y deja 150 ms sin responder. Guardia rota: 0,9 s aturdido y empuje ×1,2.

### Impacto

- Hitstop: ligero 70 ms, fuerte 110, parry 120, bloqueo 50; golpes del Custodio 80 y 90.
- Recibir un golpe empuja 22 px (corte) o 30 px (estocada) en 120 ms, sin atravesar muros.
- El Custodio no retrocede mientras prepara o ejecuta un ataque: su alcance no cambia.

### Teclado

Perder el foco suelta todas las teclas; un keyup de Shift perdido se corrige con el siguiente evento de teclado; Ctrl, Alt y Cmd no se interceptan (Ctrl+R sigue recargando) y Tab no mueve el foco del navegador.

## Animación y ayudas

- Nuevas animaciones: `sprint` (6 fotogramas) y `guard_walk` (4), añadidas al manifiesto. Si hay arte final de `walk`/`guard` pero no de estas, se usa como reserva.
- Cada ligero usa una secuencia de fotogramas distinta; el rodamiento ocupa los fotogramas 0–4 y el 5 es la recuperación; polvo al correr.
- F2 muestra fase del ataque, velocidad, acción en buffer y ventanas de cancelación abiertas.
- `sim.metrics` (en `window.__lvdu` con `?qa=1`): duración, tiempo corriendo, ataques, rodamientos, guardias, Aliento gastado, golpes, daño, golpes evitados por i-frames o posición, parries y bloqueos.

## Antes y después

| Medida | Antes | P2 |
|---|---|---|
| Segunda pulsación que ya encadena (probado cada 50 ms) | 350 ms | 250 ms |
| Tres ligeros seguidos empiezan en | 0 / 440 / 880 ms | 0 / 330 / 660 ms |
| Instantes que aceptan ligero → ligero | 34 % | 59 % |
| ligero → esquiva | 18 % | 57 % |
| fuerte → esquiva | 10 % | 38 % |
| esquiva → ligero | 20 % | 37 % |
| esquiva → esquiva | 20 % | 20 % (sin mejora) |
| Guardia tras ligero, con L mantenida | 260 ms | 100 ms |
| Tiempo hasta el 90 % de velocidad / frenada | 5 / 5 ms | 95 / 70 ms |
| Velocidad con Shift | 180 px/s | 261 px/s |
| Rodamiento: distancia / duración total | 96 px / 485 ms | 142 px / 505 ms |
| Invulnerabilidad | 0–120 ms | 80–280 ms |
| Tras agotarse: esquiva disponible / barra llena | 2,0 / 6,3 s | 1,8 / 4,8 s |

Encuentros con bots, 20 semillas (victorias · duración · daño recibido):

| Bot | Antes | P2 |
|---|---|---|
| Agresivo | 17/20 · 7,5 s · 75 | 20/20 · 6,5 s · 62 |
| Parry | 20/20 · 6,2 s · 0 | 20/20 · 6,4 s · 0 |
| Esquiva* | 20/20 · 30 s · 73 | 20/20 · 12 s · 58 |
| Tortuga | 0/20 · 34 s · 103 | 0/20 · 35 s · 103 |

\* No comparable: el bot que esquiva se ajustó (rueda en diagonal hacia el flanco y castiga con menos Aliento), porque con las reglas nuevas su lógica antigua (atacar solo con ≥38 de Aliento) dejaba algún combate sin terminar.

**El bot que machaca botones ahora gana 20 de 20** (antes 17). Encadenar más rápido lo favorece, justo lo contrario de lo que pide GDD §9. En P2 no se cambió ningún valor del Custodio salvo el empuje; se resolvió después con el jefe de dos fases ([`COMBAT_LAB.md`](COMBAT_LAB.md#balance-machacar-botones-ya-no-gana)).

Vídeos (izquierda antes, derecha P2), grabados en Chromium sin GPU con el reloj del juego avanzado paso a paso: muestran el comportamiento, no el rendimiento en tiempo real.

- [`evidence/p2/movimiento_antes_despues.mp4`](evidence/p2/movimiento_antes_despues.mp4): mismas pulsaciones en ambas versiones.
- [`evidence/p2/combate_antes_despues.mp4`](evidence/p2/combate_antes_despues.mp4): un combate con la misma política reactiva (las pulsaciones difieren porque reaccionan a lo que pasa).
- [`evidence/p2/poses_correr_rodar_guardia.jpg`](evidence/p2/poses_correr_rodar_guardia.jpg)

## Desviaciones del GDD

| GDD | P2 | Motivo |
|---|---|---|
| §7 Buffer 100 ms | 120 ms | Menos pulsaciones perdidas; sigue guardando una sola acción. |
| §7 Regeneración 18/s tras 0,70 s | 25/s tras 0,80 s | Con Aliento para correr, recuperarlo tardaba demasiado. |
| §7 Esquiva 0,36 s, ~96 px, i-frames iniciales 0,12 s, recuperación 0,12 s | 0,42 s, 140 px, 0,08–0,28 s, 0,08 s | La esquiva anterior apenas se distinguía de caminar. El coste (24) no cambia. |
| §11 F fija objetivo | Tab | Mapa de teclas de P2 (se vuelve a F en `InputMap.ts`). |
| — (no menciona correr) | Shift corre | Añadido. |

## Sin verificar

- Sensación con teclado real y GPU a 60 FPS; Chrome, Edge, Firefox y Safari de escritorio.
- Ninguna persona lo ha jugado todavía.
- El audio sintetizado no se ha escuchado.
