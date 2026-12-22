# Combat Lab (P0 + P1)

Prototipo jugable del Atrio de la Campana Muda: El Vigía contra el Custodio de Cal. Todo el arte y el audio son **placeholders generados en código**, listos para sustituirse por los assets del manifiesto.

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
| Ataque ligero (hasta 3 encadenados) | J o clic izquierdo |
| Ataque fuerte | K o clic derecho |
| Esquiva | Espacio |
| Guardia; al pulsar, ventana de parry | L |
| Fijar / soltar objetivo | F |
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

Para usar otro Chromium: `CHROMIUM_PATH=/ruta/al/binario` y, si hacen falta flags, `CHROMIUM_ARGS="..."`.

Estado a 2026-12-22: tipos sin errores, 90 pruebas Vitest y 5 e2e en verde. Las e2e y las capturas se hicieron en Chromium sin GPU (WebGL por software).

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
4. **Tañido**: el Custodio cuenta como enemigo estándar, así que lo interrumpe 0,6 s y no suma Temple. El Eco se gasta al lanzarlo aunque un golpe lo corte.
5. **Vial** interrumpido: no gasta carga.
6. **Cadena** de hasta 3 ligeros (o ligero → fuerte) desde 0,20 s de recuperación.
7. **Valores que el GDD no define** (todos en JSON): detección 400, giro 240°/s, enfriamientos de corte 0,9 s y estocada 2,2 s, estocada de presión tras 2 bloqueos, recuperación tras parry 0,85 s, hitstun 0,25 s con 1,2 s de inmunidad, guardia de 180° sin desplazamiento, rearme del parry 0,3 s.
8. Añadido `ENV-ATRIUM-OVERHEAD_ARCH` (P2) al manifiesto para probar la capa Overhead.

## Balance: machacar botones gana

GDD §9 pide que el Custodio castigue la impaciencia. Con los valores aprobados no lo hace lo suficiente: 6 ligeros lo matan antes de que él dé los 5 o 6 golpes que necesita. Medido con bots, 20 semillas por caso:

| Variante | Agresivo | Parry | Esquiva |
|---|---|---|---|
| Valores del GDD | 17/20 | 20/20 | 20/20 |
| Vida del Custodio 200 | 6/20 | 20/20 | 0/20 |
| Daño del Custodio ×1,5 | 9/20 | 20/20 | 0/20 |

Subir cifras frena el machaque pero también hunde al bot que esquiva. Los bots no son personas (el de parry reacciona con precisión perfecta), así que no se ha cambiado ningún valor: conviene decidirlo tras probarlo a mano.

## Pendiente o sin verificar

- Arte y audio finales (P2), incluidas las diagonales. El audio sintetizado no se ha escuchado.
- Ecos como moneda y marca de muerte (GDD §10): no implementados.
- Chrome, Edge, Firefox y Safari en equipos reales; 60 FPS con GPU; pantalla completa.
- Playtest con personas.

## Capturas

En [`docs/evidence/`](evidence/), tomadas del build servido en una subruta: menú, atrio, pausa, profundidad y capa Overhead, brasero, objetivo fijado, avisos de corte y estocada, parry, Temple roto, victoria, depuración y muerte.
