# Biblioteca de prompts — Seedream 5.0 Pro
Proyecto: **La Vigilia del Umbral** · v1.0
## Reglas de uso
1. Aprobar `P01` como referencia maestra del Vigía y `P11` como referencia maestra del Custodio antes de producir animaciones.
2. Para sprites de juego, generar **una imagen por fotograma y dirección**, no una hoja gigante sin control.
3. Adjuntar siempre la referencia maestra y la referencia direccional cuando estén disponibles. No cambiar modelo, proporciones, vestuario, luz ni cámara entre solicitudes.
4. Utilizar resolución 2K y relación 1:1 para fotogramas individuales cuando la interfaz lo permita. El tamaño final del sprite se normaliza después a 256×256 px.
5. Seedream produce el arte fuente; la eliminación de fondo, limpieza de alpha, alineación de pivotes, corrección de frames y empaquetado de atlas forman parte del pipeline.
6. No se aceptan fotogramas con armas recortadas, pies flotantes, cambios de máscara, manos deformes, proporciones cambiantes o fondos residuales.
7. Guardar el prompt exacto, referencias utilizadas, salida y revisión por cada asset.


## Prioridad de generación

- Primero generar P01 (Vigía) y P11 (Custodio) como referencias maestras y P02 como turnaround de 8 direcciones. No producir animaciones antes de fijar identidad.
- Para la primera Art Slice, producir solo facings `N`, `E`, `S`, `W` para los fotogramas marcados P1 en el manifiesto. El motor elige el cardinal más cercano en diagonales temporalmente.
- Producir `NE`, `SE`, `SW`, `NW` y animaciones secundarias en la expansión P4, después de validar la primera versión del combate y el estilo en pantalla.
- En cada frame, conservar la misma referencia maestra, cámara, escala, baseline y materiales.

## Candado de identidad

MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.

## P00 — Bloqueo de estilo maestro

**Uso:** Se adjunta a TODAS las solicitudes de producción. Es el candado de coherencia.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
```

**Notas de producción:** Usar además la imagen aprobada de estilo como referencia. No modificar la identidad del mundo en prompts individuales.

## P01 — Concepto maestro del protagonista (Vigía)

**Uso:** Crear la referencia oficial que fijará identidad, ropa, arma y proporciones.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Design the original playable protagonist known as THE WATCHER (El Vigía). A mysterious solitary traveler, gender-ambiguous silhouette, lean practical build, short weathered charcoal travel cloak with a split lower hem, asymmetrical aged-bronze shoulder guard on the left, layered dark leather and ash-grey cloth, cracked partial bronze mask covering the upper face, a small broken bell fragment secured to the chest with cord, one-handed broad short sword with a simple distinctive hooked guard and worn edge. No glowing eyes, no oversized fantasy armor, no cape flowing beyond practical silhouette. Full-body character concept, three-quarter isometric facing SE, neutral standing pose, entire silhouette visible, centered, clean neutral warm-grey studio backdrop, no floor props, no text, no labels, character occupies 75% of image height. This image becomes the canonical identity reference; prioritize memorable silhouette and repeatable costume construction.
```

**Notas de producción:** Guardar como REF_WATCHER_MASTER. No usar como sprite directamente; es referencia de identidad.

## P02 — Turnaround de diseño (referencia, no sprite)

**Uso:** Fijar consistencia de 8 direcciones sin generar una hoja de animación final.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Using the attached approved THE WATCHER master reference, create a clean character design turnaround reference with exactly eight separate full-body views of the SAME character: N, NE, E, SE, S, SW, W, NW. All views must show the identical mask, chest bell fragment, asymmetrical left shoulder guard, cloak cut, sword, belt, boots, body proportions and material wear. Each view is a static neutral idle stance, same scale, same light direction, same ground baseline, equal spacing, plain flat neutral background, no overlap, no text, no perspective changes between views. This is a design reference sheet only, not a game sprite atlas.
```

**Notas de producción:** Usar para detectar errores de simetría y diferencias de vestuario. No exportar directamente como spritesheet.

## P03 — Plantilla universal para fotograma del Vigía

**Uso:** Reutilizar para cada frame de idle, walk, ataque, esquiva, guardia, golpe y muerte.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
```

**Notas de producción:** Sustituir {DIRECTION}, {ACTION}, {FRAME_DESCRIPTION}. Generar una imagen por fotograma. Usar resolución 2K si la interfaz lo permite, relación 1:1. Procesar fondo/alpha y alinear pivote posteriormente.

## P04 — Idle del Vigía: cuatro poses

**Uso:** Generar los cuatro fotogramas de respiración por dirección.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Generate ONLY the single idle pose described by {FRAME_DESCRIPTION}. It belongs to a four-frame breathing loop: the change from the previous and next frame must be subtle, smooth and loopable. Keep both feet on the exact same baseline; do not translate the character across the canvas.
```

**Notas de producción:** Solicitar cuatro imágenes independientes por dirección. Cada llamada describe un único fotograma; no generar cuatro paneles en una imagen.

## P05 — Walk del Vigía: ciclo de seis fotogramas

**Uso:** Ciclo de locomoción por dirección.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Generate ONLY the single walk-cycle pose described by {FRAME_DESCRIPTION}. This pose is one position in a six-frame loop. Keep believable ground contact, consistent body scale and the same sword hand; torso counter-rotates slightly and the cloak follows with restrained delayed motion. Do not show multiple poses in one image. Avoid foot sliding when compared with adjacent frames.
```

**Notas de producción:** Seis imágenes independientes por dirección. Validar el ciclo en bucle a 10–12 fps.

## P06 — Ataque ligero: corte corto

**Uso:** Secuencia de combate rápida de seis fotogramas.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Generate ONLY the single light-attack pose described by {FRAME_DESCRIPTION}. It belongs to a six-frame compact one-handed sword-cut sequence. Keep the attack grounded and readable, no exaggerated spin, no extra trails baked into the sprite. Weapon length, guard and grip must remain identical to the reference and adjacent frames. Do not show multiple poses in one image.
```

**Notas de producción:** Los VFX del arco se generan por separado; no hornear destellos en el sprite base. Seis llamadas independientes por dirección.

## P07 — Ataque fuerte: golpe comprometido

**Uso:** Secuencia de ocho poses para ataque lento y potente.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Generate ONLY the single heavy-attack pose described by {FRAME_DESCRIPTION}. It belongs to an eight-frame committed overhead diagonal strike sequence. Strong readable silhouette, grounded feet, visible weapon weight, no spinning. The exact phase of anticipation, swing, impact, follow-through or recovery is defined only by {FRAME_DESCRIPTION}. Do not show multiple poses in one image.
```

**Notas de producción:** Ocho imágenes independientes por dirección. El tiempo de startup/recovery lo gobierna la lógica, no el generador.

## P08 — Esquiva: desplazamiento evasivo

**Uso:** Secuencia de seis poses sin cambiar escala ni cámara.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Dodge animation frame {FRAME_DESCRIPTION}. A fast low evasive step in the specified screen direction, not a roll unless the reference design indicates a roll. Six poses: compress body, initiate push-off, low displacement, maximum extension, regain footing, settle. Preserve readable feet and weapon silhouette. No smoke, no invulnerability glow, no motion blur baked in; VFX are separate.
```

**Notas de producción:** Dirección de desplazamiento y dirección de mirada pueden diferir; documentarlo si el sistema permite fijar objetivo.

## P09 — Guardia y parry

**Uso:** Crear poses diferenciables de guardia estable y desvío perfecto.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Defensive animation frame {FRAME_DESCRIPTION}. Guard pose: sword and forearm protect the chest, elbows compact, feet balanced. Perfect parry pose: a sharp small outward deflection with a clear contact angle, body remains grounded. Do not create a shield. Preserve one-handed sword and mask. Keep the face and weapon visible against transparent background.
```

**Notas de producción:** Guardia sostenida y parry usan estados lógicos distintos aunque compartan partes del ciclo.

## P10 — Reacción al impacto y muerte

**Uso:** Fotogramas de daño y caída.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the attached approved THE WATCHER master image AND approved directional reference as identity references. Produce ONE SINGLE GAME SPRITE FRAME, not a sheet, not a contact sheet, not multiple panels. Character: THE WATCHER, exact same design and proportions as reference. Facing direction: {DIRECTION}. Action: {ACTION}. Pose/frame description: {FRAME_DESCRIPTION}. Isometric 2D hand-painted sprite, full body and full weapon visible, feet grounded, character centered on a square canvas with generous transparent-cutout margin, same apparent scale as reference, foot contact point aligned to x=50% and y=90% of canvas, no cropped limbs, no motion blur, no duplicate limbs, no extra weapons. Isolated on a perfectly flat mid-value neutral background suitable for clean background removal, no cast shadow extending outside the character, no floor, no scenery, no text, no labels, no borders. Preserve exact costume, silhouette, mask, bell shard, asymmetrical armor and sword from reference. Do not redesign.
Hit reaction or death pose {FRAME_DESCRIPTION}. Hit reaction: short controlled recoil in the specified direction, no extreme deformation, no blood spray. Death: weighted collapse to the ground, preserve body proportions and equipment, do not disassemble the character. The final death pose must leave the silhouette readable on an isometric floor.
```

**Notas de producción:** Para muerte, el pie ya no es el pivote de profundidad al final; usar un pivote de cuerpo tumbado documentado.

## P11 — Concepto maestro de enemigo: Custodio de Cal

**Uso:** Crear referencia oficial del primer enemigo.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Design the original first enemy, THE CHALK WARDEN (Custodio de Cal), for this 2D isometric dark fantasy game. Former monastic sentinel, medium height but heavier than the player, body wrapped in dark faded cloth and mineral-white chalk deposits, asymmetrical pale crust built up over one shoulder and forearm, a broken tiny bell hanging from the belt, narrow obscured face under a worn hood, one-handed straight worn sword, no shield. Silhouette must be distinct from the player: hunched upper body, pale mineral shoulder mass, long wrapped forearms. Full body, three-quarter isometric facing SW, neutral combat-ready pose, same painterly brushwork and light direction as the Watcher master reference, simple neutral background, entire sword visible, no text.
```

**Notas de producción:** Guardar como REF_CHALK_WARDEN_MASTER.

## P12 — Animación del Custodio de Cal

**Uso:** Plantilla para idle, acercamiento, telegraph, ataque, recuperación, hit y death.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Use the approved CHALK WARDEN master reference. Produce ONE SINGLE isolated 2D game sprite frame. Facing direction: {DIRECTION}. State and exact pose: {FRAME_DESCRIPTION}. Preserve the mineral-white shoulder crust, hood, cloth wraps, tiny broken bell and exact sword design. Maintain identical body scale and feet baseline to the master reference. Full body and weapon visible, centered square canvas, plain neutral background for alpha extraction, no scenery, no text, no panel, no motion blur. This is the same enemy, not a redesign.
```

**Notas de producción:** Generar una imagen por pose y dirección. Custodio comparte escala y punto de anclaje del Vigía.

## P13 — Tile set de suelo del Atrio

**Uso:** Explorar tiles de terreno repetibles con costuras controladas.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Create a production-oriented 2D isometric floor tile reference sheet for THE ATRIUM OF THE SILENT BELL. Exact diamond footprint aspect ratio 2:1, each tile top surface must fit a 128x64 logical diamond when normalized. Show separate cleanly spaced examples: intact dark slate flagstone, cracked slate, chalk-dusted slate, damp slate, moss edge, broken corner/edge, shallow water stain. Every diamond shares the exact same camera projection, top-left light and edge geometry. Tiles must be seamless at their four diamond edges where applicable; no perspective convergence, no 3D render, no labels, no grid lines. The sheet is a visual reference; each approved tile will be regenerated/exported as an individual tile and checked in Tiled.
```

**Notas de producción:** No confiar en una hoja completa como atlas final. Rehacer/exportar tile por tile y testear costuras.

## P14 — Props del Atrio aislados

**Uso:** Crear brasero, columna rota, fragmentos de campana, lápidas y puerta sellada.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Create a single isolated 2D isometric environment prop: {PROP_NAME}. Design language: the silent monastic atrium, aged slate, oxidized bronze, damp dark wood, chalk deposits, ritual cords. Elevated three-quarter orthographic isometric view, consistent top-left cool light, painterly 2D brushwork, clear silhouette, full object visible, centered, plain neutral background for alpha extraction, no ground tile included unless the prop requires a contact shadow, no characters, no text, no labels. The object must be readable when displayed at small browser-game scale.
```

**Notas de producción:** Una prop por imagen. Guardar con pivote y bounding box aproximado.

## P15 — Telegraphs y VFX de combate

**Uso:** Generar efectos aislados, legibles y no invasivos.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Create one isolated 2D hand-painted game VFX asset: {EFFECT_NAME}. It must be readable at small scale and must not obscure the enemy weapon or player silhouette. Transparent-ready isolated effect, no background, no text. Style: controlled painterly particles, restrained brightness, dark fantasy pigment palette with a small warm ivory/bronze accent. The effect is a gameplay signal, not decorative noise. Keep outer edges clean and leave transparent padding. Do not include a character or weapon unless explicitly specified.
```

**Notas de producción:** VFX sugeridos: chispa de parry, arco de espada ligero, impacto pesado, polvo de esquiva, pulso Tañido, indicador de ataque horizontal y estocada.

## P16 — UI painterly legible

**Uso:** Crear paneles e iconos, con tipografía incorporada luego por código.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Design a 2D game UI skin for THE VIGIL OF THE THRESHOLD. Create separate visual assets for health bar frame, stamina bar frame, Echo gauge frame, vial icon holder, target health frame, target poise frame, interaction prompt frame, pause panel, button background and small icon family. Hand-painted aged bronze, dark slate, bone pigment, subtle etched bell motifs. Strong contrast and highly legible at 1280x720. Avoid text, letters, numbers or fake glyphs; all UI text will be rendered by the game engine. Export each element as a distinct isolated component reference, consistent corner radius and border thickness.
```

**Notas de producción:** La UI final debe construirse como elementos modulares; no usar una imagen plana con texto falso.

## P17 — Descomposición de capas Seedream

**Uso:** Separar ilustraciones complejas cuando las capas sean útiles.

```text
Given the attached approved image, decompose it into independently editable logical layers while preserving the exact original composition and appearance. Separate the playable character from the background; separate sword, cloak, mask, bell fragment, armor plates and visible accessories only when they are visually distinct. Preserve edge fidelity, avoid inventing missing pixels, do not redraw or alter proportions, maintain original scale and registration. Return clean transparent PNG layers with correct relative positions and stacking order.
```

**Notas de producción:** Usar la función oficial de layer decomposition. Seedream 5.0 Pro devuelve base + hasta 16 layers PNG alpha; comprobar bounding boxes y z-order.

## P18 — Corrección de consistencia

**Uso:** Reparar un frame que se desvió de la referencia.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Edit the attached sprite frame to match the approved character master reference exactly. Preserve the requested pose, facing direction, frame action and pixel dimensions. Correct only identity drift: mask shape, shoulder armor side, cloak cut, sword guard, bell fragment placement, belt, boots, body proportions, painterly brushwork and light direction. Do not redesign, add details, change action, alter camera, crop the feet, or change the canvas composition. Maintain the same grounded pivot and scale as the reference frame.
```

**Notas de producción:** Usar image-to-image con referencia maestra + frame desviado. Comparar antes/después.

## P19 — Fondo/arena de prueba

**Uso:** Crear concept de fondo del Atrio para luego separar capas y tiles.

```text
MASTER STYLE LOCK — LA VIGILIA DEL UMBRAL
Create original 2D hand-painted dark-fantasy game art for a browser-based isometric action RPG. Painterly digital illustration, visible controlled brushwork, layered opaque paint texture, softened edge treatment in secondary areas, crisp readable silhouette around gameplay-critical shapes, restrained chiaroscuro, muted charcoal / slate / aged bone / oxidized bronze / dark teal palette, tiny rust-red accents only when narratively meaningful. Fixed isometric camera language: elevated three-quarter view, orthographic 2D illustration, consistent top-left cool ambient light with small warm ritual light sources. The artwork must look hand-painted in 2D, NOT 3D rendered, NOT photorealistic, NOT pixel art, NOT anime, NOT vector art, NOT glossy concept-art chrome. Avoid modern objects, text, logos, watermarks, UI unless explicitly requested. Original design only; do not imitate or reproduce any existing game, artist, franchise, character, or copyrighted asset. Keep materials, proportions, lighting direction, brushwork density, and palette consistent with the approved reference image.
Paint a 2D isometric environment concept for THE ATRIUM OF THE SILENT BELL, a compact square monastic courtyard built from dark slate diamonds. Center: a cold extinguished brazier and broken bell fragments. North side: a sealed monumental stone door. East and west: low broken walls and two damaged columns. South side: the entrance threshold. Keep the central combat floor visually clean and unobstructed; use restrained rubble only at edges. Orthographic isometric projection, clear walkable ground plane, no characters, no UI, no text, no 3D render. Separate visual depth zones and maintain consistent diamond grid geometry. This is a layout/concept reference, not a final playable tileset.
```

**Notas de producción:** Después convertir a mapas Tiled y producir tiles/props individuales. No usar la imagen completa como mapa final sin colisiones.

## Tokens de sustitución para sprites

- `{DIRECTION}`: N, NE, E, SE, S, SW, W o NW (dirección en pantalla).
- `{ACTION}`: idle, walk, light_attack, heavy_attack, dodge, guard, parry, hit, death o heal.
- `{FRAME_DESCRIPTION}`: descripción precisa de la pose única del fotograma.

## Lista de prompts aprobados

P00–P19. No editar el candado maestro salvo cambio de dirección artística aprobado.
