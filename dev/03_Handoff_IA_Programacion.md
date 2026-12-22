# HANDOFF A LA IA PROGRAMADORA — LA VIGILIA DEL UMBRAL

## Mandato
Construye una vertical slice jugable en navegador para **La Vigilia del Umbral**, un juego **full 2D isométrico**. No es 2.5D ni 3D. Todos los elementos del mundo se dibujan mediante sprites 2D y tilemaps isométricos. El arte painterly será entregado como PNGs por el equipo de arte con Seedream 5.0 Pro.

Este documento y `01_GDD_Biblia_Proyecto_v1.0.docx` son la especificación aprobada. Si hay conflicto, este handoff gobierna las tareas técnicas y el GDD gobierna diseño/valores. No inventes sistemas que no estén definidos. Si una API o un comportamiento de Phaser no está claro, consulta la documentación exacta de Phaser 4.3.0 y escribe una prueba pequeña antes de incorporarlo.

## Stack fijado
- Phaser 4.3.0.
- TypeScript con `strict: true`.
- Vite para desarrollo/build.
- Tiled 1.12.x para mapas Isometric exportados a JSON.
- Arcade Physics para movimiento/colisiones simples si es adecuado; hitboxes y daño deben estar desacoplados de física general.
- Jest/Vitest u otro runner compatible para pruebas unitarias; Playwright para e2e de navegador si es viable.
- Sin backend, sin autenticación, sin multijugador en MVP.

No uses ejemplos de Phaser 3 sin verificar incompatibilidades. Fija versiones en package-lock. No actualices dependencias de manera silenciosa.

## Entregable técnico
Una aplicación que pueda iniciarse con `npm install` + `npm run dev`, compilarse con `npm run build` y probarse con `npm run test`. El build debe ser estático y publicable en una subruta. Debe abrir en navegador desktop sin plugins.

## Fases obligatorias
### P0 — Graybox
1. Configura proyecto y pantalla 1280×720 lógica con escalado proporcional/responsivo.
2. Implementa conversión isométrica y pruebas de ida/vuelta de coordenadas.
3. Implementa mapa mínimo de prueba con tile rombo, límites y objetos sólidos.
4. Implementa profundidad por punto de pies y una capa Overhead independiente.
5. Implementa movimiento WASD en ocho direcciones, diagonal normalizada y collider estable.
6. Añade debug overlay (collider, feet point, hitbox, dirección, estado) desactivable.

No avanzar a P1 si coordenadas, profundidad y colisión están rotas.

### P1 — Combat Lab
1. Estados explícitos del jugador: Idle, Move, LightAttack, HeavyAttack, Dodge, Guard, ParryWindow, Hitstun, Stagger, Heal, Interact, Dead.
2. Un único CombatSystem resuelve daño y una sola vez por hitbox/swing.
3. Input buffer y ventanas se miden en milisegundos; no se basan en FPS de animación.
4. Implementa Vida, Aliento, regeneración, costes, guardia, parry y Eco/Tañido según GDD.
5. IA finita del Custodio: Approach, Align, Telegraph, Attack, Recovery, Hitstun, Stagger, Dead.
6. Dos ataques de enemigo con telegraphs distinguibles y recuperación castigable.
7. Prioriza lógica y placeholders; no esperar a arte final.

### P2 — Art Slice
1. Sustituye placeholders usando el manifiesto de assets.
2. Importa sprites y atlas sin cambiar dimensiones/pivotes.
3. Integra animaciones con estados lógicos; no inferir daño desde la animación.
4. Añade VFX y audio temporales, después finales.
5. Verifica legibilidad a tamaño real 1280×720 y en escalado de navegador.

### P3 — Browser Alpha
1. Menú, pausa, HUD, pantalla de muerte/reintento.
2. Guardado local versionado en localStorage.
3. Ajustes básicos: volumen, mute, pantalla completa, sacudida de cámara.
4. Build estático en subruta.
5. Test manual en Chrome, Edge, Firefox y Safari de escritorio actuales.

## Arquitectura mínima
```
src/
  app/            bootstrap, config, scaling, event bus
  scenes/         BootScene, PreloadScene, MenuScene, ArenaScene, UIScene
  entities/       Player, EnemyBase, ChalkWarden
  combat/         CombatSystem, Hitbox, Hurtbox, DamageResolver, Stamina, Poise, Telegraph
  ai/             StateMachine, ChalkWardenAI, attack data
  input/          InputMap, KeyboardMouseController
  world/          IsometricCoordinates, DepthSorter, TilemapLoader, CollisionLayer
  ui/             HUD, TargetHUD, PauseMenu, InteractionPrompt
  data/           balance JSON, enemies JSON, items JSON
  persistence/    SaveManager, schema version, migration
public/assets/
  characters/ enemies/ environment/ props/ vfx/ ui/ audio/ maps/
tests/
```

Mantén datos y lógica separados. Balance de ataques/enemigos en JSON/TS data; no hardcodear todos los valores en componentes.

## Reglas isométricas
Tile lógico: 128×64 px. Para origen (ox,oy), `sx=ox+(i-j)*64`; `sy=oy+(i+j)*32`. Conversión inversa en una sola utilidad y con tests. No duplicar fórmulas por escena.

El personaje se ordena por `feetY`, no por el centro del sprite. Mantén Ground, Ground_Decor, Collision, GameplayObjects, Actors y Overhead como capas separadas o equivalentes. Colisiona usando geometría lógica, nunca por transparencia de píxeles.

Movimiento WASD se interpreta en pantalla. Normaliza el vector para que la diagonal no sea más rápida. La lógica calcula ocho sectores N/NE/E/SE/S/SW/W/NW. Durante la primera Art Slice solo existen sprites N/E/S/W: para un sector diagonal, seleccionar el cardinal más cercano (sin espejar) y evitar parpadeo en los límites usando histéresis o la última dirección cuando el ángulo esté justo en un empate. Al incorporar los diagonales en P4, usar el sprite exacto.

## Inputs
- WASD: mover.
- J / clic izquierdo: ataque ligero.
- K / clic derecho: ataque fuerte.
- Space: esquiva.
- Mantener L: guardia; pulsación inicial abre ventana de parry.
- F: fijar/soltar objetivo.
- Q: Tañido (100 Eco).
- R: Vial de Ceniza.
- E: interactuar.
- Esc: pausa.

Centraliza los inputs como acciones; evita leer teclas directamente desde entidades.

## Valores iniciales de combate
- HP player 100; movimiento base 180 px/s; input buffer 100 ms para una acción siguiente.
- Aliento 100; regeneración 18/s; retraso 0.70 s.
- Light: coste 14; daño 22; startup 0.16 s; active 0.08 s; recovery 0.28 s; alcance 104 px; arco 90°.
- Heavy: coste 30; daño 42; startup 0.32 s; active 0.10 s; recovery 0.55 s; alcance 128 px; arco 100°.
- Dodge: coste 24; duración 0.36 s; desplazamiento aprox. 96 px; i-frames 0.12 s iniciales; recuperación 0.12 s.
- Guard: reduce 70% daño inicial; bloquear cuesta 12–24 Aliento según fuerza.
- Parry: ventana 0.10 s; coste 8; +30 Eco.
- Eco 0–100; +10 por castigo tras esquiva perfecta en 0.45 s; Tañido cuesta 100 y tiene radio 160 px.
- Temple enemigo 0–100; light +18, heavy +35, parry +30; 100 causa stagger 0.9 s, luego reinicia a 30; decae tras 3 s sin presión a 12/s.

Todos los tiempos deben funcionar tanto a 60 Hz como a 120 Hz. El buffer de input debe estar probado. Una acción no debe dispararse más de una vez por key repeat o pointer repeat.

## Reglas IA del Custodio
- Nunca leer input del jugador para reaccionar antes de tiempo.
- No girar instantáneamente; orientar con velocidad limitada.
- Bloquear orientación desde el inicio del ataque hasta terminar la fase comprometida.
- Corte horizontal: telegraph 0.50 s, activo 0.12 s, alcance 112 px, arco 110°, daño 18, recuperación 0.65 s.
- Estocada: telegraph 0.62 s, activo 0.10 s, alcance 144 px, cono 35°, daño 22, recuperación 0.70 s.
- Mantener distancia, alinear y atacar. No rodear ni atacar fuera de pantalla en primera versión.

## Assets y su integración
Usa `04_Manifiesto_Assets.csv` como fuente de nombres. Formato por frame: PNG RGBA 256×256. Prioridad P1: sprites N/E/S/W. Prioridad P2: facings diagonales NE/SE/SW/NW y animaciones secundarias. Convención `{tipo}_{entidad}_{animacion}_{direccion}_{frame}`. Ejemplo `chr_watcher_walk_SE_003.png`. Direcciones N, NE, E, SE, S, SW, W, NW.

Pivot de personajes: pie en x=128, y=232 (tolerancia de arte ±2 px después de normalizar). El collider debe estar cerca del área de pies/torso inferior y no ocupar todo el rectángulo transparente. Prohíbe espejado final porque el personaje tiene diseño asimétrico.

Durante P0/P1 usa placeholder. No bloquees la programación esperando todas las animaciones.

## Persistencia
localStorage con `saveVersion`; guardar estado pequeño y robusto. Si el JSON es inválido, recuperar con defaults y no bloquear inicio. Nada de telemetría ni llamadas externas por defecto.

## Rendimiento y browser
Objetivo 60 FPS; cargar solo los assets de la escena actual; usar atlas y pooling para partículas si hace falta. No autoplay de audio antes de primera interacción. Evita depender de rutas absolutas `/assets`; soporta `base` de Vite y subruta.

Navegadores objetivo: Chrome, Edge, Firefox y Safari actuales de escritorio. Mobile touch no es objetivo P3, pero layout/canvas no debe romper cuando la ventana se estrecha.

## Pruebas de aceptación obligatorias
- Conversión iso grid→screen→grid devuelve coordenadas cercanas al original.
- Diagonal normalizada tiene misma velocidad que horizontal/vertical.
- Orden por pies permite que player pase delante/detrás de poste.
- Collider no colisiona con partes transparentes del sprite.
- Hitbox no puede hacer daño antes/después de su ventana.
- Un mismo swing no aplica daño múltiple por frame.
- Parry solo funciona dentro de 0.10 s.
- Dodge i-frames duran 0.12 s y no vuelven invulnerable toda la esquiva.
- Stamina no baja de cero ni se regenera antes del retraso.
- Telegraph siempre precede al hitbox enemigo.
- El guardado local se recupera tras recarga.
- Build funciona desde subruta.

## Conducta esperada de la IA programadora
Trabaja por fases y entrega al final de cada una: archivos modificados, comandos ejecutados, pruebas, resultado visual o captura, problemas conocidos y siguiente paso. No avances ocultando fallos. Si una decisión está cerrada aquí, no pidas al usuario confirmación repetida. Si un cambio es necesario, documenta la alternativa y conserva compatibilidad con este paquete.
