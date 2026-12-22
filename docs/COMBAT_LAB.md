# Combat Lab (P0–P2.1)

Prototipo jugable del Atrio de la Campana Muda: El Vigía contra el Custodio de Cal. Todo el arte y el audio son **placeholders generados en código**, listos para sustituirse por los assets del manifiesto.

Reglas de movimiento y combate, medidas antes/después y desviaciones del GDD: [`P2_MOVIMIENTO_Y_COMBATE.md`](P2_MOVIMIENTO_Y_COMBATE.md). Apuntado con ratón, barra de jefe y animación: [`P2.1_APUNTADO_Y_HUD.md`](P2.1_APUNTADO_Y_HUD.md).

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

- `?bot=aggressive|dodger|parrier|turtle|idle&seed=N`: un piloto automático juega; salta el menú.
- `?debug=1`: arranca con la capa de depuración.
- `?qa=1`: expone `window.__lvdu` (simulación y sonidos pedidos) para pruebas.

## Pruebas

```bash
npm test                  # unitarias y secuencia de encuentros (Vitest)
npm run test:encounters   # 5 estilos de bot × 3 semillas, con tabla de resultados
npx playwright install chromium
npm run test:e2e          # sobre el build servido en /vigilia/
```

La CI (`.github/workflows/ci.yml`) ejecuta lo mismo en cada PR y en `main`.

Para usar otro Chromium: `CHROMIUM_PATH=/ruta/al/binario` y, si hacen falta flags, `CHROMIUM_ARGS="..."`.

Estado a 2026-12-22: tipos sin errores, 133 pruebas Vitest y 8 e2e en verde. Las e2e y las capturas se hicieron en Chromium sin GPU (WebGL por software).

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

## Decisiones provisionales (revisar)

1. **Brasero** cerca de la entrada, fuera del radio de detección del Custodio: el GDD no fija su posición.
2. **No se descansa mientras el Custodio está despierto**: el GDD §10 no lo dice; sin esto el brasero rellena vida en pleno combate.
3. **Velocidad uniforme sobre el suelo**: en pantalla son 180 px/s en horizontal y 90 en vertical. Si los 180 px/s del GDD eran píxeles de pantalla, cambiar `speedSpace` a `"screen"` en `player.json`.
4. **Tañido**: el Custodio cuenta como enemigo estándar, así que lo interrumpe 0,6 s y no suma Temple (su `rank: boss` solo decide la barra del HUD). El Eco se gasta al lanzarlo aunque un golpe lo corte.
5. **Vial** interrumpido: no gasta carga.
6. **Cadena** de hasta 3 ligeros (o ligero → fuerte) desde 90 ms de recuperación.
7. **Valores que el GDD no define** (todos en JSON): detección 400, giro 240°/s, enfriamientos de corte 0,9 s y estocada 2,2 s, estocada de presión tras 2 bloqueos, recuperación tras parry 0,85 s, hitstun 0,25 s con 1,2 s de inmunidad, guardia de 180° al 40 % de velocidad, rearme del parry 0,3 s, carrera, cancelaciones, pasos y empujes (detalle en el documento de P2), zona muerta del cursor de 14 px y cursor leído a la altura del pecho (documento de P2.1).
8. Añadido `ENV-ATRIUM-OVERHEAD_ARCH` (P2) al manifiesto para probar la capa Overhead.

## Balance: machacar botones gana

GDD §9 pide que el Custodio castigue la impaciencia. Con los valores aprobados no lo hace: 6 ligeros lo matan antes de que él dé suficientes golpes, y P2 (encadenado más rápido) lo acentuó. Medido con bots, 20 semillas por caso:

| Variante del Custodio | Agresivo | Parry | Esquiva |
|---|---|---|---|
| Valores actuales | 20/20 | 20/20 | 20/20 |
| Vida 200 | 11/20 | 20/20 | 0/20 |
| Daño ×1,5 | 13/20 | 20/20 | 20/20 |
| Aturdimiento al recibir golpes 0 ms (hoy 250) | 20/20 | 20/20 | 20/20 |

Antes de P2 eran: actuales 17 · 20 · 20; vida 200: 6 · 20 · 0; daño ×1,5: 9 · 20 · 0. Con P2.1 (los bots apuntan con el "cursor") las cifras no cambian. Ahora subir el daño ya no hunde al bot que esquiva (también se le ajustó la lógica, así que no es una comparación limpia): es la opción más prometedora para probar a mano. Los bots no son personas (el de parry reacciona con precisión perfecta), así que no se ha cambiado ningún valor.

## Pendiente o sin verificar

- Arte y audio finales (P2), incluidas las diagonales. El audio sintetizado no se ha escuchado.
- Ecos como moneda y marca de muerte (GDD §10): no implementados.
- Chrome, Edge, Firefox y Safari en equipos reales; 60 FPS con GPU; pantalla completa.
- Playtest con personas.

## Capturas

En [`docs/evidence/`](evidence/): vídeos y capturas de P2.1 en [`evidence/p21/`](evidence/p21/), y antes/después de P2 en [`evidence/p2/`](evidence/p2/). Las de P1 (con los controles antiguos) se tomaron del build servido en una subruta: menú, atrio, pausa, profundidad y capa Overhead, brasero, objetivo fijado, avisos de corte y estocada, parry, Temple roto, victoria, depuración y muerte.
