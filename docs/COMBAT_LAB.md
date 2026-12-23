# Combat Lab (P0–P2.1 y jefe)

Prototipo jugable del Atrio de la Campana Muda: El Vigía contra el Custodio de Cal. El escenario usa las [ilustraciones de `public/assets/escenario`](#arte-del-escenario); personajes, efectos y HUD siguen siendo **placeholders generados en código**, listos para sustituirse por los assets del manifiesto. El audio usa los archivos de `public/assets/audio` ([`AUDIO.md`](AUDIO.md)).

Reglas de movimiento y combate, medidas antes/después y desviaciones del GDD: [`P2_MOVIMIENTO_Y_COMBATE.md`](P2_MOVIMIENTO_Y_COMBATE.md). Apuntado con ratón, barra de jefe y animación: [`P2.1_APUNTADO_Y_HUD.md`](P2.1_APUNTADO_Y_HUD.md). Fases, patrones y memoria del Custodio: [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md).

## Ejecutar

Requiere Node 22.12+ (o 24, o 26+).

```bash
npm ci
npm run dev       # http://localhost:5173
npm run build     # comprueba tipos y genera dist/ (estático, sirve en cualquier subruta)
npm run preview   # sirve dist/ en http://localhost:4173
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
| Interactuar (Brasero) | E |
| Pausa y ajustes | Esc |
| Depuración (colliders, hitboxes, estados) | F2 o la tecla a la izquierda del 1 |

En los menús: W/S para elegir, A/D para ajustar y Enter o Espacio para confirmar (también flechas y ratón). En la pantalla de muerte Espacio no confirma, para no reintentar por accidente al esquivar.

## Parámetros de URL para QA

- `?bot=aggressive|dodger|parrier|turtle|idle|walker|circler_cw|circler_ccw|hugger|punisher|competent&seed=N`: un piloto automático juega; salta el menú.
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

Estado a 2026-12-22: tipos sin errores, 182 pruebas Vitest y 8 e2e en verde. Las e2e y las capturas se hicieron en Chromium sin GPU (WebGL por software).

## Estructura

```
src/sim, entities, combat, ai, movement, world   reglas del juego, sin Phaser (testeables en Node)
src/data/                                        balance en JSON, validado al cargar y en pruebas
src/scenes, render, camera, ui, audio, animation presentación (Phaser)
src/input, persistence, qa                       controles, guardado local y bots
public/assets/maps/                              mapa Tiled isométrico (.tmj)
tests/{unit,encounters,e2e}
```

La simulación avanza en pasos fijos de 5 ms, así que las ventanas en ms no dependen de los FPS. `CombatSystem` es el único punto que aplica daño.

## Sustituir placeholders

Copiar los archivos en `public/assets/` (cualquier subcarpeta) con el nombre del manifiesto; no hace falta tocar código.

| Tipo | Nombre |
|---|---|
| Vigía | `chr_watcher_<animación>_<N…NW>_<000>.png` |
| Custodio | `enm_chalkwarden_<animación>_<N…NW>_<000>.png` |
| Entorno y props | `env_atrium_*.png`, `prop_atrium_*.png` |
| VFX y HUD | `vfx_combat_*.png`, `ui_hud_*.png` |
| Audio | `aud_sound_<nombre>.ogg`, `.mp3` o `.wav` |

- Personajes: lienzo 256×256 con los pies en (128, 232); se muestran al 50 %.
- El resto de PNG se escala al ancho de su placeholder conservando la proporción, así que conviene respetar su encuadre. En los marcos del HUD, también la zona de relleno (`src/render/textures/uiArt.ts`).
- Si falta un fotograma se usa el placeholder. Sin sprite diagonal se usa el cardinal más cercano, sin espejar.

## Arte del escenario

Los PNG de `public/assets/escenario/` no se modifican: al cargar se recortan, se reducen y se ajustan a la proyección 2:1 (`src/render/textures/escenarioArt.ts`). Dónde va cada pieza se decide en `src/render/escenarioLayout.ts` a partir del mapa.

| PNG | Uso |
|---|---|
| `Piso_1`–`Piso_4` | 16 losas; una por casilla según su tipo |
| `muro_2`, `muro_1` | Tramos de muro intacto y roto, y los dos muñones; espejados en el muro norte |
| `puerta_1`, `columna_1`, `campana_1` | Portón, columnas y campana (también en el menú) |
| `farol_1`, `farol_1_apagado` | Brasero encendido y apagado (el apagado se derivó del encendido) |

- Para cambiar un dibujo, sustituir el PNG conservando el encuadre (otra resolución sirve). Si cambia el encuadre, hay que volver a medir los puntos de apoyo en `escenarioArt.ts`.
- Un PNG con nombre del manifiesto (`prop_atrium_broken_bell.png`…) tiene prioridad sobre la ilustración.
- Sin dibujo propio: la placa de la inscripción (hecha con una losa), el polvo de cal del suelo (generado) y el escombro (una losa con cascotes). El arco superior no se muestra.

## Decisiones provisionales (revisar)

1. **Brasero** cerca de la entrada, fuera del radio de detección del Custodio: el GDD no fija su posición.
2. **No se descansa mientras el Custodio está despierto**: el GDD §10 no lo dice; sin esto el brasero rellena vida en pleno combate.
3. **Velocidad uniforme sobre el suelo**: en pantalla son 180 px/s en horizontal y 90 en vertical. Si los 180 px/s del GDD eran píxeles de pantalla, cambiar `speedSpace` a `"screen"` en `player.json`.
4. **Tañido**: el Custodio cuenta como enemigo estándar, así que lo interrumpe 0,6 s y no suma Temple (su `rank: boss` solo decide la barra del HUD), salvo en el cambio de fase o con el Temple roto. El Eco se gasta al lanzarlo aunque un golpe lo corte.
5. **Vial** interrumpido: no gasta carga.
6. **Cadena** de hasta 3 ligeros (o ligero → fuerte) desde 90 ms de recuperación.
7. **Valores que el GDD no define** (todos en JSON): detección 400, giro 240°/s, patrones, fases y memoria del jefe (documento del jefe), más peso de los golpes anti-guardia tras 2 bloqueos, recuperación tras parry 0,85 s, hitstun 0,25 s con 1,2 s de inmunidad, guardia de 180° al 40 % de velocidad, rearme del parry 0,3 s, carrera, cancelaciones, pasos y empujes (detalle en el documento de P2), zona muerta del cursor de 14 px y cursor leído a la altura del pecho (documento de P2.1).
8. Añadido `ENV-ATRIUM-OVERHEAD_ARCH` (P2) al manifiesto para probar la capa Overhead.

## Balance: machacar botones ya no gana

GDD §9 pide que el Custodio castigue la impaciencia. Hasta P2.1 no lo hacía: el bot que solo ataca ganaba 20 de 20. Ahora gana 0 de 40, y tampoco bastan alejarse, rodearlo o solo castigar. El jefe tiene 900 de vida para acercar el combate a 3–4 minutos: el bot «competente» gana más o menos la mitad de las veces, en unos 3. Las medidas y cómo ajustarlo están en [`JEFE_CUSTODIO.md`](JEFE_CUSTODIO.md#resultados-con-bots). Los bots no son personas: falta probarlo a mano.

## Pendiente o sin verificar

- Arte final (P2), incluidas las diagonales.
- Audio: la mezcla está medida, pero nadie la ha escuchado dentro del juego, y los WAV pesan 70 MB.
- Ecos como moneda y marca de muerte (GDD §10): no implementados.
- Chrome, Edge, Firefox y Safari en equipos reales; 60 FPS con GPU; pantalla completa.
- Playtest con personas, en especial la dificultad del jefe.

## Capturas

En [`docs/evidence/`](evidence/): el jefe en [`evidence/jefe/`](evidence/jefe/), vídeos y capturas de P2.1 en [`evidence/p21/`](evidence/p21/), y antes/después de P2 en [`evidence/p2/`](evidence/p2/). Las de P1 (con los controles antiguos) se tomaron del build servido en una subruta: menú, atrio, pausa, profundidad y capa Overhead, brasero, objetivo fijado, avisos de corte y estocada, parry, Temple roto, victoria, depuración y muerte.
