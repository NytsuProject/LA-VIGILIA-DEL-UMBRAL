PtDesigns — Arcane Laboratory v1.0

24 static 2D fantasy dungeon pixel-art props. An arcane workbench, potions,
crystals, a telescope, grimoire and cauldron.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt) — free for personal and commercial use, no attribution required.

WHAT THESE ARE (AND ARE NOT)
- Individual transparent PNG props (RGBA), mixed sizes (132–272 px wide,
  196–269 px tall).
- Painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint.
- Not a tile set or grid-aligned, and not animated (single frame per prop).
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).

CONTENTS
- sprites/ — 24 trimmed PNGs, 8 px transparent padding on every side, named
  NN_name.png.
- atlas.png — all sprites in one sheet (1088×1614).
- manifest.json — per sprite: file, size, suggested pivot, atlas_rect [x, y,
  w, h] (top-left origin), sha256.
- asset_index.csv — same data as a spreadsheet.
- previews/ — labelled contact sheets on dark and light backgrounds (1x and 2x
  nearest-neighbour).
- Example renders of these props placed in rooms built from the separate free
  Fantasy Dungeons Foundations tile pack (the floor/wall tiles are not
  included here):
- examples/04_arcane_laboratory_furnished.png
- examples/04_arcane_laboratory_furnished_2x.png
- source/source_sheet.png — the original generated sheet the sprites were cut
  from (alpha-cleaned).
- LICENSE.txt, README.txt.

SPRITES
  No.  name                                      size (px)
  01   arcane_workbench                          226×220
  02   alchemy_cabinet                           177×269
  03   spell_lectern                             193×229
  04   brass_telescope                           190×234
  05   glass_retort                              204×216
  06   copper_still                              200×231
  07   crystal_cluster                           179×207
  08   potion_bottle_cluster                     193×230
  09   reagent_jar_cluster                       200×196
  10   mortar_and_pestle                         189×224
  11   astronomical_globe                        226×235
  12   brass_hourglass                           137×230
  13   enchanted_lantern                         132×244
  14   open_grimoire                             272×201
  15   scroll_rack                               211×217
  16   rune_stone                                189×248
  17   floating_crystal_held_within_metal_stand  165×243
  18   mushroom_planter                          232×219
  19   herb_bundle_on_rack                       232×215
  20   specimen_jar                              145×232
  21   empty_cauldron                            220×220
  22   ink_and_quill_tray                        240×237
  23   ritual_bowl                               229×196
  24   wizard_stool                              174×217

USING IN GODOT 4
Tested in Godot 4.7.2 (Compatibility renderer): all 24 sprites import, match
their atlas regions pixel-for-pixel and display correctly.
- Set Project Settings → Rendering → Textures → Default Texture Filter =
  Nearest (or set the filter per Sprite2D) to keep edges crisp.
- Leave mipmaps off for 2D use.
- For a bottom-centre anchor, set the Sprite2D centered = false and offset =
  -pivot_pixels.
- To use the atlas, create an AtlasTexture from atlas.png with region =
  Rect2(atlas_rect).

PIVOTS
pivot_pixels is a suggested bottom-centre point (width/2, height−8), not a
measured ground-contact point. Wall decor, rugs and items placed on tables
need manual adjustment.

KNOWN LIMITATIONS
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).
- 08 potion_bottle_cluster and 09 reagent_jar_cluster: similar glassware
  groups.
- 05 glass_retort, 06 copper_still: same idea as the Medieval Apothecary
  pieces.
- 17 floating_crystal_held_within_metal_stand: soft glow edge pixels.
- Softest edges after cleanup (share of visible pixels that stay
  semi-transparent): 04 brass_telescope (32%), 17
  floating_crystal_held_within_metal_stand (29%), 05 glass_retort (27%), 19
  herb_bundle_on_rack (23%).

QC APPLIED FOR V1.0
- Opaque areas made fully opaque: body pixels stored at alpha 224–254 (faintly
  see-through) were snapped to 255. Edge anti-aliasing is kept.
- Invisible alpha haze (alpha 1–8) removed around every sprite; hidden RGB
  under fully transparent pixels zeroed (prevents halos when filtering).
- Tiny detached specks removed where found; every sprite re-trimmed with 8 px
  padding and the atlas rebuilt.
- Verified: every PNG opens, RGBA, consistent 8 px padding, no clipping, no
  duplicate sprites, manifest/CSV sizes and atlas rects match the sprites
  pixel-for-pixel.
- The bundled custom permission text was replaced with CC0 1.0.

PtDesigns


NOTES AND DETAILS FROM THE STORE PAGE

ARCANE LABORATORY (24 PROPS)
An arcane workbench, potions, crystals, a telescope, grimoire and cauldron.
Includes: arcane workbench, alchemy cabinet, spell lectern, brass telescope,
glass retort, copper still, crystal cluster, potion bottle cluster, reagent
jar cluster, mortar and pestle, astronomical globe, brass hourglass, enchanted
lantern, open grimoire, scroll rack, rune stone, floating crystal held within
metal stand, mushroom planter, herb bundle on rack, specimen jar, empty
cauldron, ink and quill tray, ritual bowl, wizard stool.
Notes: 08 potion_bottle_cluster and 09 reagent_jar_cluster: similar glassware
groups. 05 glass_retort, 06 copper_still: same idea as the Medieval Apothecary
pieces. 17 floating_crystal_held_within_metal_stand: soft glow edge pixels.
Download: fantasy_dungeons_arcane_laboratory_sprites_v1.0.zip

ABOUT THE FANTASY DUNGEONS SET
A complete free fantasy dungeon set for 2D games: five themed prop packs of 24
sprites each, plus a Foundations pack of 51 isometric floor, wall, door,
window, fence and edge tiles on a 128x64 grid. Everything is released under
CC0.
Each pack is a separate download on the PtDesigns itch.io page, so grab only
what you need. There is no all-in-one zip.

WHAT'S IN EVERY ZIP (WHOLE SET)
- Individual transparent PNGs (sprites/ or tiles/)
- atlas.png: every asset in one sheet
- manifest.json: size, pivot / anchor, atlas_rect and sha256 for each asset
- asset_index.csv: the same data as a spreadsheet
- Contact sheets on dark and light backgrounds (1x and 2x)
- Furnished example renders
- README.txt with Godot 4 import notes (Nearest filter, pivots, AtlasTexture
  regions) and LICENSE.txt

KNOWN LIMITATIONS (WHOLE SET)
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items (cups, tools, animals) are as large as
  furniture. Scale props individually in your engine; the furnished examples
  do this.
- Props are a painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint. They are static (one frame each), not
  animated, and not grid-aligned.
- Foundations floor tiles have a thin dark outline, so the grid stays visible.
  Material patterns are not edge-seamless and there are no autotile rules.
  Floor variants are subtle, and special walls only come in the primary wall
  material.
- Prop scales in the example scenes were chosen by eye; the props are not
  calibrated to the tile grid.
- Some items repeat in spirit across packs (barrels, baskets, wall clocks,
  blank signs). Signs and screens are intentionally blank, with no readable
  text.

LICENSE
CC0 1.0 (public domain): use in personal and commercial projects, modify
freely, no attribution required (credit is appreciated but optional).

AI DISCLOSURE
Designed by PtDesigns, Packaged with AI tools.
