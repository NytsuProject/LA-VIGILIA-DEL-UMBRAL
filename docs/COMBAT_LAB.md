# Combat Lab (exploración y jefe)

Prototipo jugable: El Vigía recorre la zona bajo la campana y se enfrenta al Custodio de Cal en el Atrio de la Campana Muda. Personajes y mazmorra usan el [arte de `public/assets`](#arte-de-personajes-y-mazmorra); la sala del jefe, las [ilustraciones de `escenario`](#arte-de-la-sala-del-jefe); efectos y HUD siguen siendo **generados en código**. El audio usa los archivos de `public/assets/audio` ([`AUDIO.md`](AUDIO.md)).

Reglas de movimiento y combate, medidas antes/después y desviaciones del GDD: [`P2_MOVIMIENTO_Y_COMBATE.md`](P2_MOVIMIENTO_Y_COMBATE.md). Apuntado con ratón, barra de jefe y animación: [`P2.1_APUNTADO_Y_HUD.md`](P2.1_APUNTADO_Y_HUD.md). Fases, patrones y memoria del Custodio: [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md).

## Recorrido

Portería (inicio) → claustro (dos guardias) → biblioteca al este (un guardia y el cofre) o antesala al oeste (Brasero del Umbral) → umbral → Atrio (jefe).

- **Guardianes del Claustro** (`src/data/enemies/guard.json`): 150 de vida y cuatro golpes derivados de los del Custodio, con el 65 % del daño y 140 ms más de aviso. Despiertan al verte a 300 px, te siguen rodeando muros y columnas, y vuelven a su puesto si se alejan 560 px de él o si pasan 3 s seguidos sin verte o a más de 450 px.
- **Cofre**: una carga más de Vial, ahora y en cada descanso.
- **Brasero**: restaura y repone a los guardias (un jefe vencido no vuelve). Si has descansado, al morir reapareces allí; el cofre sigue abierto.
- **Portón**: el Custodio solo despierta cuando entras en su sala; el portón se cierra mientras dura el combate.
- Ni se descansa ni se saquea mientras alguien te persigue.

El mapa es `public/assets/maps/claustro.tmj` (Tiled): salas en la capa `Rooms` (lo de fuera es muro), obstáculos en `Collision` y puntos de juego y muebles en `GameplayObjects`.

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
| Interactuar (Brasero y cofre) | E |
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

Estado a 2026-12-22: tipos sin errores, 222 pruebas Vitest y 10 e2e en verde. Las e2e y las capturas se hicieron en Chromium sin GPU (WebGL por software).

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

## Arte de personajes y mazmorra

Las hojas originales (`public/assets/Personaje`, `Personaje_2` y `Escenario_2`) no se cargan en el navegador ni van en el build. `npm run sprites` recorta los fotogramas que se usan y los empaqueta en `public/assets/sprites/` (unos 10 MB). Las listas de animaciones de `src/animation/spec.ts` y `scripts/pack-sprites.mjs` deben coincidir (lo comprueba `tests/unit/sprites.test.ts`).

| Quién | Hojas | Notas |
|---|---|---|
| Vigía | `Personaje` (Knight) | El arte no trae espada: los golpes se leen por las estelas |
| Guardianes | `Personaje` (Knight), teñidos de óxido | Puñetazos, patadas, giro y salto |
| Custodio | `Personaje_2` (GreatSwordKnight): reposo, marcha y tajo | Celeste rebajado al empaquetar; cae con la hoja Knight, ampliada y teñida |
| Mazmorra | `Escenario_2/Dungeon Pry` | Cada tile cubre 2 × 2 casillas |

## Arte de la sala del jefe

Los PNG de `public/assets/escenario/` no se modifican: al cargar se recortan, se reducen y se ajustan a la proyección 2:1 (`src/render/textures/escenarioArt.ts`). Dónde va cada pieza se decide en `src/render/escenarioLayout.ts` a partir del mapa.

| PNG | Uso |
|---|---|
| `Piso_1`–`Piso_4` | 16 losas; una por casilla según su tipo |
| `muro_2`, `muro_1` | Tramos de muro intacto y roto, y los dos muñones; espejados en el muro norte |
| `puerta_1`, `columna_1`, `campana_1` | Portón, columnas y campana (también en el menú) |
| `farol_1`, `farol_1_apagado` | Brasero de la antesala, encendido y apagado (el apagado se derivó del encendido) |

- Para cambiar un dibujo, sustituir el PNG conservando el encuadre (otra resolución sirve). Si cambia el encuadre, hay que volver a medir los puntos de apoyo en `escenarioArt.ts`.
- Sin dibujo propio: la placa de la inscripción (hecha con una losa), el polvo de cal del suelo (generado) y el escombro (una losa con cascotes). El arco superior no se muestra.

## Sustituir lo generado en código

Copiar los archivos en `public/assets/` (fuera de las carpetas de origen y de `sprites/`) con el nombre del manifiesto; no hace falta tocar código.

| Tipo | Nombre |
|---|---|
| Entorno y props de la sala del jefe | `env_atrium_*.png`, `prop_atrium_*.png` (tienen prioridad sobre las ilustraciones) |
| VFX y HUD | `vfx_combat_*.png`, `ui_hud_*.png` |
| Audio | `aud_sound_<nombre>.ogg`, `.mp3` o `.wav` |

Cada PNG se escala al ancho de lo que sustituye conservando la proporción, así que conviene respetar su encuadre. En los marcos del HUD, también la zona de relleno (`src/render/textures/uiArt.ts`).

## Decisiones provisionales (revisar)

1. **Brasero** cerca de la entrada, fuera del radio de detección del Custodio: el GDD no fija su posición.
2. **No se descansa mientras el Custodio está despierto**: el GDD §10 no lo dice; sin esto el brasero rellena vida en pleno combate.
3. **Velocidad uniforme sobre el suelo**: en pantalla son 180 px/s en horizontal y 90 en vertical. Si los 180 px/s del GDD eran píxeles de pantalla, cambiar `speedSpace` a `"screen"` en `player.json`.
4. **Tañido**: el Custodio cuenta como enemigo estándar, así que lo interrumpe 0,6 s y no suma Temple (su `rank: boss` solo decide la barra del HUD), salvo en el cambio de fase o con el Temple roto. El Eco se gasta al lanzarlo aunque un golpe lo corte.
5. **Vial** interrumpido: no gasta carga.
6. **Cadena** de hasta 3 ligeros (o ligero → fuerte) desde 90 ms de recuperación.
7. **Valores que el GDD no define** (todos en JSON): detección 400, giro 240°/s, patrones, fases y memoria del jefe (documento del jefe), más peso de los golpes anti-guardia tras 2 bloqueos, recuperación tras parry 0,85 s, hitstun 0,25 s con 1,2 s de inmunidad, guardia de 180° al 40 % de velocidad, rearme del parry 0,3 s, carrera, cancelaciones, pasos y empujes (detalle en el documento de P2), zona muerta del cursor de 14 px y cursor leído a la altura del pecho (documento de P2.1).
8. Añadido `ENV-ATRIUM-OVERHEAD_ARCH` (P2) al manifiesto para probar la capa Overhead.
9. **Guardias, cofre y recorrido**: el GDD no los define; se pueden ajustar en `guard.json` y en el mapa.

## Balance: machacar botones ya no gana

GDD §9 pide que el Custodio castigue la impaciencia. Hasta P2.1 no lo hacía: el bot que solo ataca ganaba 20 de 20. Ahora gana 0 de 40, y tampoco bastan alejarse, rodearlo o solo castigar. El jefe tiene 900 de vida para acercar el combate a 3–4 minutos: el bot «competente» gana más o menos la mitad de las veces, en unos 3. Las medidas y cómo ajustarlo están en [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md#resultados-con-bots). Los bots no son personas: falta probarlo a mano.

## Pendiente o sin verificar

- Arte: Vigía sin espada; muerte propia del Custodio; efectos y HUD finales. La sala del jefe y la mazmorra usan estilos distintos y se nota en la junta.
- Exploración y guardias: probados con pruebas automáticas, sin playtest con personas.
- Audio: la mezcla está medida, pero nadie la ha escuchado dentro del juego, y los WAV pesan 70 MB.
- Ecos como moneda y marca de muerte (GDD §10): no implementados.
- Chrome, Edge, Firefox y Safari en equipos reales; 60 FPS con GPU; pantalla completa.
- Playtest con personas, en especial la dificultad del jefe.

## Capturas

En [`docs/evidence/`](evidence/): el jefe en [`evidence/jefe/`](evidence/jefe/), vídeos y capturas de P2.1 en [`evidence/p21/`](evidence/p21/), y antes/después de P2 en [`evidence/p2/`](evidence/p2/). Las de P1 (con los controles antiguos) se tomaron del build servido en una subruta: menú, atrio, pausa, profundidad y capa Overhead, brasero, objetivo fijado, avisos de corte y estocada, parry, Temple roto, victoria, depuración y muerte.
