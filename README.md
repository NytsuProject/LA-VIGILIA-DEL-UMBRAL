# LA VIGILIA DEL UMBRAL — Paquete de producción v1.0

Este paquete reemplaza la dirección anterior 2.5D. El proyecto ahora es **full 2D isométrico**, ejecutable en navegador y con arte producido mediante Seedream 5.0 Pro.

## Archivos
- `docs/01_GDD_Biblia_Proyecto_v1.0.docx`: documento maestro de diseño y especificación.
- `art/02_Biblioteca_Prompts_Seedream_5_0_Pro.md`: prompts de identidad, personajes, animaciones, entorno, VFX, UI y corrección.
- `dev/00_Prompt_Inicio_IA_Programadora.md`: mensaje inicial listo para pegar en la IA de programación.
- `dev/03_Handoff_IA_Programacion.md`: especificación técnica completa para la IA que implementará el juego.
- `production/04_Manifiesto_Assets.csv`: lista de recursos previstos y prioridades.
- `production/05_Checklist_Pipeline_QA.md`: controles de arte, animación, mapa, combate y navegador.

## Prototipo jugable
El Combat Lab (primer nivel explorable y jefe) se ejecuta con `npm ci && npm run dev`. Detalles, pruebas y decisiones provisionales en [`docs/COMBAT_LAB.md`](docs/COMBAT_LAB.md).

## Orden recomendado
1. Entregar GDD + prompt inicial + handoff + manifest a la IA programadora.
2. Implementar P0 Graybox sin arte final.
3. En paralelo, crear referencias maestras de arte y validar estilo.
4. Implementar P1 Combat Lab.
5. Producir los assets P1 con Seedream según la biblioteca de prompts.
6. Integrar P2 Art Slice.
7. Terminar P3 Browser Alpha y probar en los navegadores objetivo.

## Plan de arte por fases
- Prioridad P1 del manifiesto: fotogramas esenciales en cuatro direcciones N/E/S/W.
- Prioridad P2/P4: facings diagonales y animaciones secundarias, después de validar el combate.
- La lógica del juego admite ocho direcciones desde el inicio; cuando falte un sprite diagonal, se usa el cardinal más cercano sin espejar.

## Decisiones cerradas
- Full 2D isométrico; no modelos 3D.
- Painterly dark fantasy original.
- Phaser 4.3.0 + TypeScript + Vite.
- Tiled isométrico, tile lógico 128×64.
- Navegador de escritorio como primera plataforma.
- Protagonista: El Vigía. Primer enemigo: Custodio de Cal. Primera arena: Atrio de la Campana Muda.
- Seedream 5.0 Pro genera imágenes fuente; limpieza, pivotes, atlases y QA son pasos obligatorios.

## Nota de control
Seedream 5.0 Pro genera imágenes, no animaciones jugables ni audio. Los fotogramas se limpian, alinean y empaquetan en atlas; el audio se produce con una herramienta aparte o placeholders durante el prototipo.


Los valores de combate están aprobados para pruebas iniciales, no como balance final. Cualquier ajuste posterior debe registrarse con evidencia de playtest. El título de trabajo requiere verificación de marca antes de lanzamiento comercial.
