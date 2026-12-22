# PROMPT DE INICIO — IA PROGRAMADORA

Vas a construir la vertical slice de **La Vigilia del Umbral**, un Soulslike **full 2D isométrico para navegador**. Antes de escribir código, lee por completo:
1. `docs/01_GDD_Biblia_Proyecto_v1.0.docx`
2. `dev/03_Handoff_IA_Programacion.md`
3. `production/04_Manifiesto_Assets.csv`

Estas decisiones ya están aprobadas: Phaser 4.3.0 + TypeScript + Vite; Tiled Isometric; sprites painterly 2D; navegador desktop; primera zona Atrio de la Campana Muda; jugador El Vigía; enemigo Custodio de Cal. No preguntes al usuario por decisiones ya fijadas y no reintroduzcas 2.5D, modelos 3D ni un motor distinto.

**Empieza por P0 Graybox, no por contenido final.** Crea el proyecto ejecutable, la conversión de coordenadas isométricas testeada, el mapa de prueba, la profundidad por pies, colisiones y movimiento WASD de ocho direcciones. Usa formas/colores temporales, todavía no dependas de los sprites Seedream. Entrega un resumen de archivos, comandos y pruebas ejecutadas, además de una captura de la arena funcionando.

Después de que P0 pase sus criterios, sigue P1 Combat Lab según el handoff. No avances fases si existen errores críticos en coordenadas, colisiones o estados de combate. Mantén código modular, TypeScript strict, datos de balance fuera de la lógica, tests y build estática compatible con subrutas. Consulta documentación oficial de Phaser 4.3.0; no copies código Phaser 3 sin verificarlo.

Cuando falte una imagen, usa placeholder con el nombre/ruta exactos del manifiesto para que luego podamos sustituirlo sin reescribir código. No inventes nuevos assets ni cambies nombres sin actualizar el manifiesto. No incluyas backend, login o multijugador en la vertical slice.
