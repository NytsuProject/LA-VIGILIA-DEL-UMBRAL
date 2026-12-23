PtDesigns — Ancient Crypt v1.0

24 static 2D fantasy dungeon pixel-art props. A sarcophagus, altar, statues,
urns, braziers, bones and candles.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt) — free for personal and commercial use, no attribution required.

WHAT THESE ARE (AND ARE NOT)
- Individual transparent PNG props (RGBA), mixed sizes (138–285 px wide,
  165–280 px tall).
- Painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint.
- Not a tile set or grid-aligned, and not animated (single frame per prop).
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).

CONTENTS
- sprites/ — 24 trimmed PNGs, 8 px transparent padding on every side, named
  NN_name.png.
- atlas.png — all sprites in one sheet (1140×1680).
- manifest.json — per sprite: file, size, suggested pivot, atlas_rect [x, y,
  w, h] (top-left origin), sha256.
- asset_index.csv — same data as a spreadsheet.
- previews/ — labelled contact sheets on dark and light backgrounds (1x and 2x
  nearest-neighbour).
- Example renders of these props placed in rooms built from the separate free
  Fantasy Dungeons Foundations tile pack (the floor/wall tiles are not
  included here):
- examples/05_ancient_crypt_furnished.png
- examples/05_ancient_crypt_furnished_2x.png
- source/source_sheet.png — the original generated sheet the sprites were cut
  from (alpha-cleaned).
- LICENSE.txt, README.txt.

SPRITES
  No.  name                     size (px)
  01   stone_sarcophagus        251×225
  02   carved_stone_altar       237×244
  03   mourning_statue          180×261
  04   broken_stone_column      171×239
  05   funerary_urn             150×247
  06   sealed_reliquary         222×253
  07   bronze_brazier           183×246
  08   stone_offering_table     241×209
  09   old_candle_cluster       177×228
  10   bone_pile                255×170
  11   skull_on_pedestal        141×240
  12   cracked_memorial_plaque  184×235
  13   ceremonial_shield        171×237
  14   ancient_sword_on_stand   285×209
  15   stone_basin              203×231
  16   incense_burner           138×253
  17   ritual_goblet            139×211
  18   closed_stone_chest       244×200
  19   rolled_burial_cloth      244×165
  20   stone_bench              239×173
  21   wilted_wreath            216×245
  22   carved_obelisk           156×280
  23   stone_lantern            161×271
  24   ancient_bell_on_stand    231×279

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
- 03 mourning_statue: very large relative to 14 ancient_sword_on_stand (scale
  issue very visible in the example scene).
- 16 incense_burner: smoke wisps are semi-transparent.
- 21 wilted_wreath: muted, low contrast.
- Labels fixed: in the source pack the names of ids 21–23 were shifted (21 was
  labelled carved_obelisk but is the wreath, etc.); renamed to
  21_wilted_wreath, 22_carved_obelisk, 23_stone_lantern.
- Softest edges after cleanup (share of visible pixels that stay
  semi-transparent): 16 incense_burner (37%), 14 ancient_sword_on_stand (24%),
  07 bronze_brazier (24%), 21 wilted_wreath (24%).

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

ANCIENT CRYPT (24 PROPS)
A sarcophagus, altar, statues, urns, braziers, bones and candles.
Includes: stone sarcophagus, carved stone altar, mourning statue, broken stone
column, funerary urn, sealed reliquary, bronze brazier, stone offering table,
old candle cluster, bone pile, skull on pedestal, cracked memorial plaque,
ceremonial shield, ancient sword on stand, stone basin, incense burner, ritual
goblet, closed stone chest, rolled burial cloth, stone bench, wilted wreath,
carved obelisk, stone lantern, ancient bell on stand.
Notes: 03 mourning_statue: very large relative to 14 ancient_sword_on_stand
(scale issue very visible in the example scene). 16 incense_burner: smoke
wisps are semi-transparent. 21 wilted_wreath: muted, low contrast.
Download: fantasy_dungeons_ancient_crypt_sprites_v1.0.zip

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
