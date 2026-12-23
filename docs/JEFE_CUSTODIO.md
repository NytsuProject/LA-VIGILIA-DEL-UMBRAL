# IA de jefe del Custodio de Cal

El Custodio es un jefe de dos fases con combos, amagos, ataques de área y una memoria corta de hábitos del jugador. Los valores están en [`src/data/enemies/chalkWarden.json`](../src/data/enemies/chalkWarden.json), que se valida al cargar.

Dos iteraciones: la primera (sobre P2.1, `8fe01d5`) construyó el jefe; la segunda responde a una partida de prueba.

## Segunda iteración: lo que se vio al jugarlo

| Queja | Cambios | Antes → ahora (bots) |
|---|---|---|
| Muere demasiado rápido | Vida 240 → 900 | Victoria del bot competente: ~40 s → ~2,9 min de mediana |
| Alejarse andando evita muchos ataques | Persecución y acometida, pausa cortada al huir, Estocada de avance más larga, Brote más lejos | En llano sin paredes: 0 → 9–10 golpes/min andando y 2–3 corriendo; distancia media 760–930 → 420–450 px |
| Rodear evita la mayoría | Anticipación limitada, realineado entre golpes, Molinete, paso atrás y respuesta al flanco | Golpes que tocan a quien rodea: 35–51 % → 63–73 %; el bot que rodea gana 22 → 0 de 40 |

## Anticipación: limitada y visible

- Solo usa posiciones pasadas (los últimos 0,4 s). Nunca lee el input.
- Solo adelanta si el movimiento es sostenido (≥90 px/s y casi en línea o en arco): cambiar de dirección la rompe.
- Como mucho 55° de giro y 110 px. Cada golpe de cada patrón decide si adelanta y cuánto (`leadMs`).
- Apunta **antes** de anunciar. Desde el aviso, el área no se mueve.
- Gira a 240°/s como máximo, también entre golpes. En un combo, un golpe dirigido no se anuncia hasta que termina de girarse (hasta 0,5 s más de pausa), así que el giro se ve.
- Lo que sigue funcionando: la Estocada de avance casi nunca toca a quien lo rodea de cerca, y los golpes muy retardados (≥0,95 s) se evitan andando.

## Arquitectura

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Datos | `data/enemies/chalkWarden.json` | Ataques, patrones, fases, movimiento, anticipación y memoria. Ningún patrón está escrito en código. |
| Cuerpo | `entities/ChalkWarden.ts` | Vida, Temple, golpe en curso y reacciones (hitstun, parry, stagger, transición). No decide. |
| Cerebro | `ai/ChalkWardenAI.ts` | Cuándo acercarse o perseguir, qué patrón elegir, a dónde apuntar, cuándo seguir o abandonar un combo, cambio de fase. |
| Memoria | `ai/PlayerMemory.ts` | Hábitos y trayectoria del jugador a partir de lo que se ve. |
| Daño | `combat/CombatSystem.ts` | Único punto que aplica daño. |
| Presentación | `render/`, `audio/`, `ui/` | Avisos, sonidos, fase 2 y depuración; solo leen estado y eventos. |

```
Dormant → Alert → Approach → Align → Telegraph → Attack → Recovery → Reposition → Approach
                                        ↑            │
                                        └── enlace ──┘   siguiente golpe del combo
Telegraph ──amago──→ enlace → Telegraph
Alternativos: Hitstun, Stagger, Transition (cambio de fase), Dead
```

## Fases

| Fase | Desde | Pausa entre patrones | Peso de la adaptación | Patrones |
|---|---|---|---|---|
| 1 · Dominio | 100 % de vida | 0,7–1,2 s | ×0,5 | 15 |
| 2 · Despertar | ≤50 % | 0,45–0,9 s | ×1 | los 15 más 8: combos largos, amago, Torbellino, Acoso, retardados y Brote y avance |

La transición dura 1,5 s: no ataca ni recibe daño, se anuncia con sonido y onda, y no corta un golpe ya avisado. La barra del jefe marca el umbral y luego muestra «· Despertar».

## Ataques

| Ataque | Forma | Aviso | Activo | Recuperación | Daño |
|---|---|---|---|---|---|
| Corte | abanico 112 px / 110° | 0,50 s | 0,12 s | 0,65 s | 18 |
| Revés | abanico 116 px / 130° | 0,50 s | 0,12 s | 0,70 s | 16 |
| Estocada | cono 144 px / 35° | 0,62 s | 0,10 s | 0,70 s | 22 |
| Estocada de avance | franja 420 × 40 px, avanza hasta 240 px | 0,70 s | 0,11 s | 0,90 s | 20 |
| Hendidura | franja 180 × 40 px | 0,56 s | 0,09 s | 0,75 s | 24 |
| Caída de cal | círculo de 58 px, 78 px delante | 0,85 s | 0,10 s | 1,00 s | 30 |
| Barrido | abanico 128 px / 230° | 0,76 s | 0,14 s | 0,85 s | 20 |
| Estallido de cal | círculo de 132 px a su alrededor | 0,95 s | 0,10 s | 1,10 s | 24 |
| Brote de cal | círculo de 54 px donde estará el jugador (hasta 460 px) | 0,80 s | 0,10 s | 0,80 s | 18 |
| Molinete | círculo de 116 px a su alrededor | 0,64 s | 0,12 s | 0,80 s | 18 |

El corte y la estocada sueltos conservan alcance, arco, tiempos y daño del GDD §9. Dentro de un combo un golpe puede anunciarse antes o después (por ejemplo, la estocada del Castigo frontal usa 0,52 s), nunca menos de 0,45 s. La embestida no se lanza contra una columna y se detiene antes del punto al que apunta.

## Patrones

| Patrón | Golpes | Fase | Se vuelve más probable si el jugador… |
|---|---|---|---|
| Corte | corte | 1 y 2 | se pega |
| Corte retardado | corte (0,9 s) | 1 y 2 | castiga mucho |
| Cortes cruzados | corte → revés | 1 y 2 | lo rodea o se queda de frente |
| Estocada | estocada | 1 y 2 | se queda de frente o lo rodea |
| Hendidura | hendidura | 1 y 2 | se queda de frente |
| Castigo frontal | corte → estocada | 1 y 2 | se queda de frente o castiga mucho |
| Estocada de presión | estocada → caída | 1 y 2 | usa mucho la guardia |
| Caída de cal | caída | 1 y 2 | usa mucho la guardia |
| Estallido | estallido | 1 y 2 | se pega, flanquea o lo rodea |
| Avance | embestida | 1 y 2 | se queda lejos o se aleja |
| Embestida retardada | embestida (1,05 s) | 1 y 2 | se aleja o castiga mucho |
| Persecución | corte → embestida | 1 y 2 | se aleja |
| Barrido | barrido | 1 y 2 | flanquea, lo rodea o rueda siempre al mismo lado |
| Molinete | molinete | 1 y 2 | flanquea, lo rodea o se pega; también responde al flanco al recuperarse |
| Brote de cal | brote | 1 y 2 | se aleja o se queda lejos |
| Presión | corte → revés → caída | 2 | usa la guardia o castiga mucho |
| Amago y barrido | caída fingida → barrido | 2 | castiga mucho o rueda siempre al mismo lado |
| Barrido y estallido | barrido → estallido | 2 | se pega, flanquea o rueda siempre al mismo lado |
| Torbellino | barrido → molinete | 2 | lo rodea o flanquea |
| Hendidura retardada | hendidura (0,95 s) → corte | 2 | castiga mucho o se queda de frente |
| Caída retardada | caída (1,2 s) | 2 | usa la guardia o castiga mucho |
| Brote y avance | brote → embestida | 2 | se queda lejos o se aleja |
| Acoso | embestida → corte → embestida | 2 | se aleja o se queda lejos |

## Cómo decide

- Solo elige entre patrones de su fase, sin enfriamiento, cuyo primer golpe llega a la distancia actual.
- Peso = peso de fase × (1 + hábitos × peso de la adaptación) × penalización por repetición (×0,3 el último, ×0,6 el penúltimo) × 3 para los patrones anti-guardia tras 2 bloqueos.
- A menos de 140 px ataca en cuanto puede. Más lejos, cada 0,45–0,9 s decide con un 45 % si usa un ataque de distancia; si no, se acerca andando.
- Si el jugador huye (≥90 px/s alejándose): decide cada 0,15–0,3 s con un 90 %, camina a ×1,45 (×1,7 más allá de 300 px) y corta la pausa entre patrones.
- Entre patrones, si lo rodean de cerca, da un paso atrás para recuperar el frente. Si al terminar una recuperación el jugador está a 100° o más de su frente, hay un 60 % de Molinete.
- Antes de cada golpe de un combo comprueba que el jugador siga a tiro. Si se ha salido, abandona y sufre la recuperación completa.
- Al salir de un hitstun puede contraatacar, siempre con aviso.
- Entre patrones retrocede si el jugador está encima y, si está cerca, da pasos laterales.

## Memoria: qué «aprende»

Solo conducta visible: distancia, guardia levantada, ataques durante sus recuperaciones, lado del rodamiento, si el jugador va al flanco mientras él no puede girar, si lo rodea y si se aleja. Los hábitos se olvidan (vida media 3,5 s; castigos y rodamientos, los últimos 5 y 4) y se borran al reintentar o descansar. Los hábitos solo ponderan la siguiente elección; la trayectoria reciente sirve para perseguir y apuntar. Ninguna de las dos cambia un golpe ya anunciado. F2 muestra el patrón en curso y los hábitos más altos.

## Reglas de justicia

- Aviso mínimo de 0,45 s (validado en los datos).
- El área se fija al empezar el aviso y el Custodio no gira hasta que termina el golpe.
- En un combo, el siguiente impacto llega al menos 0,3 s después de acabar el hitstun del anterior. Tras un amago, el golpe real tarda 0,6 s o más.
- Un parry corta el combo y abre la recuperación larga. Romper el Temple o usar Tañido entre golpes descarta el patrón.
- Cada ataque se reconoce por su contorno, su icono, la marca en el suelo y el sonido; el color solo agrupa familias. La Estocada de avance comparte icono y sonido con la Estocada (se distingue por la franja); el Molinete comparte sonido y color con el Barrido (se distingue por el anillo completo y la doble flecha). Dos puntos bajo el icono: vienen más golpes.
- Ataca siempre en pantalla: en simulaciones con la cámara del juego (11 estilos de bot y huida corriendo), ningún aviso ni golpe salió con él fuera de la vista de 1280 × 720. La mayor distancia fue 515 px.
- Una prueba automática juega los 23 patrones, con los combos forzados hasta el final: reaccionando no antes de 0,25 s a cada aviso y rodando justo antes del impacto, ninguno hace daño; quieto, todos lo hacen. Los golpes pesados sueltos (aviso ≥0,7 s) también se esquivan andando.
- Ojo con el Aliento: rodar los dos golpes de un combo cuesta 48. Con menos, andando no siempre se escapa del segundo (sobre todo en Cortes cruzados).
- Parar el Brote de cal evita el daño, pero no afecta al Custodio: no es su arma.

## Resultados con bots

40 semillas por bot; victorias · duración mediana (de todos los combates) · daño recibido. «Antes» es la versión probada (240 de vida) con los mismos bots.

| Bot | Cómo juega | Antes | Ahora |
|---|---|---|---|
| Parry | parry con precisión perfecta | 40/40 · 14 s · 3 | 39/40 · 69 s · 38 |
| Esquiva | rueda cada golpe (anda si no tiene Aliento) y castiga | 40/40 · 47 s · 0 | 20/40 · 174 s · 106 |
| Competente | reflejos de 0,22–0,32 s y un 10 % de fallos; rueda, para o anda; se cura | 39/40 · 40 s · 47 | 19/40 · 160 s · 188 |
| Castigador | solo rueda si le van a dar; castiga todo | 36/40 · 88 s · 45 | 0/40 · 59 s · 110 |
| Rodea (horario / antihorario) | camina en círculo y castiga | 22/40 y 21/40 · 22 s · 92 | 0/40 · 16 s · 109 |
| Se aleja | se va andando y castiga de paso | 0/40 · 27 s · 114 | 0/40 · 26 s · 155 |
| Pegado | se pega y castiga | 0/40 · 8 s · 110 | 0/40 · 9 s · 109 |
| Agresivo / Tortuga / Quieto | solo ataca / solo guarda / nada | 0/40 | 0/40 |

El Vigía tiene 100 de vida y 3 viales de 45: un «daño recibido» por encima de 100 es daño que se ha curado.

Competente con tres niveles de reflejos (60 semillas; duración mediana de las victorias):

| Vida · daño | Novato | Competente | Experto |
|---|---|---|---|
| 800 · ×1 | 9/60 | 40/60 · 2,7 min | 60/60 · 2,9 min |
| **900 · ×1 (publicado)** | 5/60 | 33/60 · 2,9 min | 55/60 · 3,2 min |
| 900 · ×0,85 | 14/60 | 51/60 · 3,0 min | 60/60 · 3,2 min |

Los bots no son personas: no aprenden patrones ni dudan al castigar. Se espera que un combate humano dure más que el del bot y que la dificultad baje con la práctica, pero no está medido.

## Escenarios automatizados

[`tests/encounters/scenarios.test.ts`](../tests/encounters/scenarios.test.ts). Todos salvo el 5 fallan con la versión anterior.

1. Alejarse andando en un llano: ≥5 golpes/min y distancia media <650 px, en las dos fases.
2. Huir corriendo: ≥1 golpe/min y distancia media <800 px.
3. Rodear en sentido horario: más del 58 % de sus golpes tocan.
4. Rodear en sentido antihorario: lo mismo.
5. Pegarse: más del 90 % de golpes tocan y el jugador pierde siempre.
6. Castigar huecos sin defenderse: no gana nunca.
7. Jugando bien: gana al menos 4 de 12, con una mediana de 2 a 4 minutos.

## Ajustar

| Quiero… | Cambiar |
|---|---|
| Combate más corto | `maxHp` (900; fijan la cifra `tests/unit/rules.test.ts`, el e2e y el escenario 7) |
| Menos letal sin acortarlo | `attacks.*.damage` (×0,85 ≈ competente 51/60) |
| Menos castigo al rodearlo | `anticipation.maxLeadDeg`, `patterns[].steps[].leadMs`, `movement.linkAlignMs` |
| Poder alejarte | `movement.pursuitSpeedFactor`, `rushSpeedFactor` |
| Que el parry no acorte tanto | `parriedRecoveryMs`, `poise.parryGain` |
| Más o menos respiro | `phases[].repositionMs` |
| Quitar o añadir un combo | `patterns` (la validación rechaza combos sin margen de reacción) |

## Desviaciones del GDD y del handoff

| Documento | Ahora |
|---|---|
| §9: enemigo estándar de duelo con corte y estocada | Jefe de dos fases, 10 ataques y 23 patrones |
| §9: vida 120 («hipótesis de prueba») | 900 |
| §9: movimiento ligeramente más lento que el jugador | 150 px/s frente a 180; persiguiendo al que huye, 217–255 px/s. Corriendo (261) aún le ganas, mientras dure el Aliento |
| §9: estocada de presión si repite guardia | Más probable (×3), no obligatoria; la Caída de cal también cuenta |
| §9 y handoff: no rodear al jugador | Pasos laterales cortos entre patrones (`strafeSpeedFactor`) |
| §9: orientación bloqueada durante el ataque | Se cumple en cada golpe; entre golpes de un combo se reorienta |
| §9: avisos de 0,50 s (corte) y 0,62 s (estocada) | Iguales sueltos; en algunos combos, 0,46 y 0,52 s |
| §7: el parry da 30 de Temple | No al parar el Brote de cal |
| §7: a un jefe el Tañido solo le causa presión | Lo sigue interrumpiendo 0,6 s, salvo en la transición o con el Temple roto |

## Animaciones y audio

El audio usa los archivos de `public/assets/audio` (tabla en [`AUDIO.md`](AUDIO.md)). Las animaciones siguen siendo placeholders y estos nombres todavía no están en `production/04_Manifiesto_Assets.csv`: `telegraph_` y `attack_` de `backslash`, `cleave`, `overhead`, `sweep`, `burst` y `eruption`, más `awaken`. La embestida usa las de `thrust` y el Molinete las de `sweep`. Si hay arte final de `slash`/`thrust`/`idle`, se usa como reserva.

## Evidencia

Chromium sin GPU con el reloj del juego avanzado a mano: muestra el comportamiento, no el rendimiento.

- [Los diez avisos](evidence/jefe/01_avisos_10_ataques.jpg) (de izquierda a derecha y de arriba abajo: corte, revés, estocada, embestida, hendidura, caída, barrido, estallido, brote, molinete).
- De la primera iteración (240 de vida, sin Molinete): [vídeo de las dos fases](evidence/jefe/jefe_dos_fases.mp4), [cambio de fase](evidence/jefe/02_cambio_de_fase.jpg), [fase 2](evidence/jefe/03_fase_2.jpg), [depuración de la IA](evidence/jefe/04_depuracion_ia.jpg).

## Sin verificar

- La segunda iteración no la ha jugado nadie: la dificultad a 900 y la lectura del Molinete están sin validar.
- Nadie ha escuchado la mezcla dentro del juego; solo se ha medido (ver [`AUDIO.md`](AUDIO.md#medido-y-pendiente)).
- 60 FPS con GPU y navegadores de escritorio reales.
