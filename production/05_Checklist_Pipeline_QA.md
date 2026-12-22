# Pipeline de producción y QA — La Vigilia del Umbral

## A. Orden de producción
1. Congelar y archivar la referencia de estilo del proyecto.
2. Generar concepto maestro del Vigía y del Custodio.
3. Aprobar turnaround de ocho direcciones para ambos.
4. Generar primero idle/walk/attack/dodge/guard/hit del Vigía.
5. Generar idle/walk/telegraph/attack/hit/stagger del Custodio.
6. Producir el Atrio: suelo, bordes, colisiones, props y overhead.
7. Producir VFX de combate y HUD modular.
8. Alinear pivotes, normalizar tamaño, revisar alpha y empaquetar atlas.
9. Integrar en Phaser y validar a escala real.
10. Solo después producir death/heal completos, props de fondo y contenido P2.

## B. Revisión de cada imagen Seedream
- [ ] Es la entidad correcta y coincide con la referencia maestra.
- [ ] La dirección solicitada es inequívoca.
- [ ] No hay extremidades, dedos, armas o accesorios fusionados.
- [ ] No cambia la mano del arma, máscara, armadura asimétrica ni proporción.
- [ ] Los pies tocan suelo; el pivote es consistente.
- [ ] No hay recortes accidentales ni motion blur.
- [ ] Fondo eliminado; canal alpha limpio; no quedan halos.
- [ ] Lienzo 256×256 y escala uniforme tras normalización.
- [ ] Nombre de archivo y metadatos cumplen manifiesto.
- [ ] Se ha probado en el juego, no solo en un visor de imágenes.

## C. Revisión de spritesheet/atlas
- [ ] Todas las celdas tienen igual tamaño.
- [ ] El pivot no salta durante el ciclo.
- [ ] El personaje no se desliza durante walk.
- [ ] La espada no cambia de tamaño/forma entre fotogramas.
- [ ] El arma no desaparece en frames intermedios.
- [ ] El loop no tiene salto visual.
- [ ] FPS de animación respeta el GDD.

## D. Revisión de mapa isométrico
- [ ] Tile 128×64, costuras correctas.
- [ ] Capa Ground separada de Ground_Decor.
- [ ] Colisiones no dependen de transparencia de PNG.
- [ ] Pies del jugador ordenan correctamente delante/detrás.
- [ ] Overhead cubre al jugador cuando corresponde.
- [ ] Las zonas transitables son claras visualmente.
- [ ] Las paredes no ocultan telegraphs críticos.

## E. Revisión de combate
- [ ] Startup/active/recovery medidos en ms.
- [ ] Ataques solo dañan durante active.
- [ ] Un swing aplica como máximo un impacto por objetivo.
- [ ] Stamina/Eco/Temple reflejan los valores reales.
- [ ] Parry se activa únicamente en ventana.
- [ ] Esquiva tiene i-frames parciales y no invulnerabilidad completa.
- [ ] Los ataques enemigos se anuncian antes del daño.
- [ ] No existe tracking instantáneo del enemigo durante un ataque comprometido.

## F. Revisión navegador
- [ ] Chrome desktop.
- [ ] Edge desktop.
- [ ] Firefox desktop.
- [ ] Safari desktop.
- [ ] 60 FPS objetivo.
- [ ] Pantalla completa/ventana.
- [ ] Pausar al perder foco.
- [ ] Audio inicia tras interacción.
- [ ] Build funciona desde subruta.
- [ ] Save local persiste y recupera tras recarga.
