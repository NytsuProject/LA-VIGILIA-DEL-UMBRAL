# Combat Lab: primer nivel explorable y jefe

Prototipo jugable: El Vigía explora el monasterio bajo la campana y se enfrenta al Custodio de Cal en el Atrio de la Campana Muda. Los personajes usan sus [hojas de `public/assets`](#arte-de-personajes); todo el escenario, las [ilustraciones de `escenario`](#arte-del-escenario); efectos y HUD siguen siendo **generados en código**. El audio usa los archivos de `public/assets/audio` ([`AUDIO.md`](AUDIO.md)).

Reglas de movimiento y combate, medidas antes/después y desviaciones del GDD: [`P2_MOVIMIENTO_Y_COMBATE.md`](P2_MOVIMIENTO_Y_COMBATE.md). Apuntado con ratón, barra de jefe y animación: [`P2.1_APUNTADO_Y_HUD.md`](P2.1_APUNTADO_Y_HUD.md). Fases, patrones y memoria del Custodio: [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md).

## Recorrido

Camino principal: A → B → D → E → F → G. El sector C es un desvío opcional desde el claustro.

| Sector | Qué hay | Recompensa |
|---|---|---|
| **A** Portería del Umbral | Inicio | Inscripción que enseña el parry y el Tañido |
| **B** Claustro del Agua Quieta | Alberca, un guardia de ronda | — |
| **C** Capítulo de los Estandartes | Un centinela y un guardia agazapado tras una pilastra | Ampolla de ceniza (+1 carga de Vial) e inscripción |
| **D** Campanario Caído | La campana caída y el **Guardián Mayor** (élite) | Sello del campanario (+20 de vida máxima) |
| **E** Galería de los Caídos | Cuerpos; uno de ellos no está muerto | Cordón del campanero (+15 de Aliento máximo) |
| **F** Antesala del Brasero | Brasero del Umbral y la tranca de un atajo de vuelta al claustro | Inscripción con pistas sobre el jefe |
| **G** Atrio de la Campana Muda | El Custodio de Cal | — |

- **Guardias** (`src/data/enemies/guard.json`): 150 de vida y los golpes del Custodio con el 65 % del daño y 140 ms más de aviso. Despiertan al verte a 300 px, te siguen rodeando muros y columnas, y vuelven a su puesto si se alejan 560 px de él o si pasan 3 s seguidos sin verte o a más de 450 px.
- **Ronda**: camina despacio por su circuito, parando en cada punto. Si la pierdes, vuelve a donde te vio y sigue.
- **Emboscados**: agazapados o tendidos entre los caídos, solo reaccionan a menos de 140 px y con línea de visión (o si se les golpea); tardan al menos 0,9 s en levantarse.
- **Guardián Mayor** (`elder.json`): 280 de vida, 80 % del daño del Custodio, 100 ms más de aviso y sus propios patrones. El Tañido no lo interrumpe: le suma 40 de Temple. Vencido, no vuelve al descansar ni al reintentar.
- **Reliquias**: se conservan al morir y al descansar.
- **Atajo**: la puerta entre el claustro y la antesala está atrancada; la tranca está del lado de la antesala y, levantada, el atajo queda abierto.
- **Brasero**: restaura y repone a los guardias (ni el jefe ni el Guardián Mayor vencidos vuelven). Si has descansado, al morir reapareces allí.
- **Guardado**: el avance (brasero, reliquias, atajo y Guardián Mayor) solo dura mientras no salgas al menú ni recargues la página. Entre sesiones solo se recuperan los ajustes.
- **Portón**: el Custodio solo despierta cuando entras en su sala; el portón se sella mientras dura el combate.
- Mientras alguien te persigue no se descansa, saquea, lee ni acciona nada.

El mapa es `public/assets/maps/claustro.tmj` (Tiled, editable a mano):

- `Rooms`: salas en celdas enteras (lo de fuera es muro). `sector` y `title` las nombran en pantalla; `north`/`west` eligen muro alto (`tall`) o parapeto (`low`); `floor`, el tipo de losa.
- `Collision`: columnas, pilastras, alberca, campana y peanas.
- `GameplayObjects`: `enemy_spawn` (con `enemy`, y opcionalmente `patrol`, `lookAt` y `ambush`), `relic` (`reward`: `vial`, `health` o `stamina`), `plaque` (`title`, `text`, `side`), `remains`, `shortcut` + `lever` (mismo `id`), `brazier` y los muebles (`prop`).

## Ejecutar

Requiere Node 22.12+ (o 24, o 26+).

```bash
npm ci
npm run dev       # http://localhost:5173
npm run build     # comprueba tipos y genera dist/ (estático, sirve en cualquier subruta)
npm run preview   # sirve dist/ en http://localhost:4173
npm run sprites   # vuelve a empaquetar los atlas si cambia el arte
```

## Controles

| Acción | Tecla / ratón |
|---|---|
| Moverse (8 direcciones) | WASD |
| Apuntar (hacia dónde mira el Vigía) | Ratón |
| Correr (gasta Aliento) | Shift + WASD |
| Ataque ligero (hasta 3 encadenados) | J o clic izquierdo |
| Ataque fuerte | K o clic derecho |
| Esquiva (rodamiento) | Espacio |
| Guardia (se puede andar); al pulsar, ventana de parry | F |
| Tañido (100 Eco) | Q |
| Vial de Ceniza | R |
| Interactuar (brasero, reliquias, inscripciones, tranca) | E |
| Pausa y ajustes | Esc |
| Depuración (colliders, hitboxes, estados) | F2 o la tecla a la izquierda del 1 |

En los menús: W/S para elegir, A/D para ajustar y Enter o Espacio para confirmar (también flechas y ratón). En la pantalla de muerte Espacio no confirma, para no reintentar por accidente al esquivar.

## Parámetros de URL para QA

- `?bot=aggressive|dodger|parrier|turtle|idle|walker|circler_cw|circler_ccw|hugger|punisher|competent&seed=N`: un piloto automático juega; salta el menú.
- `?start=boss`: empieza a las puertas del jefe.
- `?debug=1`: arranca con la capa de depuración.
- `?qa=1`: expone `window.__lvdu` (simulación, sonidos pedidos y música en curso) para pruebas.

## Pruebas

```bash
npm test                  # unitarias y secuencia de encuentros (Vitest)
npm run test:encounters   # 11 estilos de bot × 3 semillas (con tabla) y 7 escenarios del jefe
npx playwright install chromium
npm run test:e2e          # sobre el build servido en /vigilia/
```

La CI (`.github/workflows/ci.yml`) ejecuta lo mismo en cada PR y en `main`.

Para usar otro Chromium: `CHROMIUM_PATH=/ruta/al/binario` y, si hacen falta flags, `CHROMIUM_ARGS="..."`.

Estado a 2026-12-22: tipos sin errores, 235 pruebas Vitest y 10 e2e en verde. Las e2e y las capturas se hicieron en Chromium sin GPU (WebGL por software).

## Estructura

```
src/sim, entities, combat, ai, movement, world   reglas del juego, sin Phaser (testeables en Node)
src/data/                                        balance en JSON, validado al cargar y en pruebas
src/scenes, render, camera, ui, audio, animation presentación (Phaser)
src/input, persistence, qa                       controles, guardado local y bots
public/assets/maps/                              mapa Tiled isométrico (.tmj)
public/assets/sprites/                           atlas generados por scripts/pack-sprites.mjs
tests/{unit,encounters,e2e}
```

La simulación avanza en pasos fijos de 5 ms, así que las ventanas en ms no dependen de los FPS. `CombatSystem` es el único punto que aplica daño.

## Arte de personajes

El arte fuente (`public/assets/Personaje`, `Personaje_2`, `Escenario_2` y `Mas recursos`) no se carga en el navegador ni va en el build. `npm run sprites` recorta los fotogramas que se usan y los empaqueta en `public/assets/sprites/`. Las listas de animaciones de `src/animation/spec.ts` y `scripts/pack-sprites.mjs` deben coincidir (lo comprueba `tests/unit/sprites.test.ts`).

| Quién | Hojas | Notas |
|---|---|---|
| Vigía | `Personaje` (Knight) | El arte no trae espada: los golpes se leen por las estelas |
| Guardianes y caídos | `Personaje` (Knight), teñidos de óxido | Puñetazos, patadas, giro y salto; agazapados (`Crouch`) o tendidos (`Die`) |
| Guardián Mayor | `Personaje` (Knight), más grande y de bronce | — |
| Custodio | `Personaje_2` (GreatSwordKnight): reposo, marcha y tajo | Celeste rebajado al empaquetar; cae con la hoja Knight, ampliada y teñida |

## Arte del escenario

Los PNG de `public/assets/escenario/` no se modifican: al cargar se recortan, se reducen y se ajustan a la proyección 2:1 (`src/render/textures/escenarioArt.ts` para la sala del jefe, `levelArt.ts` para el resto). Dónde va cada pieza se decide en `src/render/escenarioLayout.ts` (atrio) y `levelLayout.ts` (salas), a partir del mapa.

| PNG | Uso |
|---|---|
| `Piso_1`–`Piso_4` | 16 losas; una por casilla según su tipo |
| `muro_2`, `muro_1` | Muros intactos y rotos; de `muro_2`, además, parapetos bajos y pilastras; de `muro_1`, muñones y escombros |
| `puerta_1` | Portón del atrio, puerta del atajo (cerrada y abierta) y estandartes |
| `columna_1` | Columnas (enteras y cortadas) y peanas de las reliquias |
| `campana_1` | La campana del atrio y la del menú, y la campana caída |
| `farol_1`, `farol_1_apagado` | Brasero de la antesala, encendido y apagado (el apagado se derivó del encendido) |

- Para cambiar un dibujo, sustituir el PNG conservando el encuadre (otra resolución sirve). Si cambia el encuadre, hay que volver a medir los recortes y puntos de apoyo en `escenarioArt.ts` y `levelArt.ts`.
- Sin dibujo propio, pintados en código: la alberca, la tranca, las reliquias, el marco de las inscripciones, el polvo de cal y el escombro del atrio (una losa con cascotes). El arco superior no se muestra.

## Sustituir lo generado en código

Copiar los archivos en `public/assets/` (fuera de las carpetas de origen y de `sprites/`) con el nombre del manifiesto; no hace falta tocar código.

| Tipo | Nombre |
|---|---|
| Entorno y props de la sala del jefe | `env_atrium_*.png`, `prop_atrium_*.png` (tienen prioridad sobre las ilustraciones) |
| VFX y HUD | `vfx_combat_*.png`, `ui_hud_*.png` |
| Audio | `aud_sound_<nombre>.ogg`, `.mp3` o `.wav` |

Cada PNG se escala al ancho de lo que sustituye conservando la proporción, así que conviene respetar su encuadre. En los marcos del HUD, también la zona de relleno (`src/render/textures/uiArt.ts`).

## Decisiones provisionales (revisar)

1. **Brasero** en la antesala del jefe (sector F), fuera del radio de detección del Custodio: el GDD no fija su posición.
2. **No se interactúa mientras te persiguen** (brasero, reliquias, inscripciones, tranca): el GDD §10 no lo dice; sin esto el brasero rellena vida en pleno combate.
3. **Velocidad uniforme sobre el suelo**: en pantalla son 180 px/s en horizontal y 90 en vertical. Si los 180 px/s del GDD eran píxeles de pantalla, cambiar `speedSpace` a `"screen"` en `player.json`.
4. **Tañido**: el Guardián Mayor (élite) recibe 40 de Temple sin interrumpirse, como pide el GDD. El Custodio, en cambio, sigue contando como enemigo estándar: lo interrumpe 0,6 s y no suma Temple, salvo en el cambio de fase o con el Temple roto (el GDD dice que a un jefe solo le causa presión). El Eco se gasta al lanzarlo aunque un golpe lo corte.
5. **Vial** interrumpido: no gasta carga.
6. **Cadena** de hasta 3 ligeros (o ligero → fuerte) desde 90 ms de recuperación.
7. **Valores que el GDD no define** (todos en JSON): detección 400, giro 240°/s, patrones, fases y memoria del jefe (documento del jefe), más peso de los golpes anti-guardia tras 2 bloqueos, recuperación tras parry 0,85 s, hitstun 0,25 s con 1,2 s de inmunidad, guardia de 180° al 40 % de velocidad, rearme del parry 0,3 s, carrera, cancelaciones, pasos y empujes (detalle en el documento de P2), zona muerta del cursor de 14 px y cursor leído a la altura del pecho (documento de P2.1).
8. Añadido `ENV-ATRIUM-OVERHEAD_ARCH` (P2) al manifiesto para probar la capa Overhead.
9. **Nivel, guardias y reliquias**: el GDD no define los sectores ni las recompensas; se ajustan en el mapa, `guard.json`, `elder.json` y `player.json` (`relics`).

## Balance: machacar botones ya no gana

GDD §9 pide que el Custodio castigue la impaciencia. Hasta P2.1 no lo hacía: el bot que solo ataca ganaba 20 de 20. Ahora gana 0 de 40, y tampoco bastan alejarse, rodearlo o solo castigar. El jefe tiene 900 de vida para acercar el combate a 3–4 minutos: el bot «competente» gana más o menos la mitad de las veces, en unos 3. Las medidas y cómo ajustarlo están en [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md#resultados-con-bots). Los bots no son personas: falta probarlo a mano.

## Pendiente o sin verificar

- Arte: Vigía sin espada; muerte propia del Custodio; efectos y HUD finales; alberca, tranca y reliquias con dibujo propio.
- Nivel: probado con pruebas automáticas y capturas, sin playtest con personas (dificultad del Guardián Mayor, emboscadas, orientación). Guardias y Guardián Mayor no muestran vida: sin objetivo fijado, solo el jefe tiene barra ([desviación ya anotada de P2.1](P2.1_APUNTADO_Y_HUD.md)).
- Audio: la mezcla está medida, pero nadie la ha escuchado dentro del juego, y los WAV pesan 70 MB.
- Guardar el avance entre sesiones: no implementado.
- Ecos como moneda y marca de muerte (GDD §10): no implementados.
- Chrome, Edge, Firefox y Safari en equipos reales; 60 FPS con GPU; pantalla completa.
- Playtest con personas, en especial la dificultad del jefe.

## Capturas

En [`docs/evidence/`](evidence/): el nivel en [`evidence/nivel/`](evidence/nivel/), el jefe en [`evidence/jefe/`](evidence/jefe/), vídeos y capturas de P2.1 en [`evidence/p21/`](evidence/p21/), y antes/después de P2 en [`evidence/p2/`](evidence/p2/). Las de P1 (con los controles antiguos) se tomaron del build servido en una subruta: menú, atrio, pausa, profundidad y capa Overhead, brasero, objetivo fijado, avisos de corte y estocada, parry, Temple roto, victoria, depuración y muerte.
