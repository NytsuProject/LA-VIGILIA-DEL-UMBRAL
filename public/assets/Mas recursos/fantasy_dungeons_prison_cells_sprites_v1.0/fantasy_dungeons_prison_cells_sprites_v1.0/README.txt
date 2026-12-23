PtDesigns — Prison Cells v1.0

24 static 2D fantasy dungeon pixel-art props. A cell gate, cots, shackles, a
guard desk, cages, chains and a stockade.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt) — free for personal and commercial use, no attribution required.

WHAT THESE ARE (AND ARE NOT)
- Individual transparent PNG props (RGBA), mixed sizes (121–246 px wide,
  143–279 px tall).
- Painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint.
- Not a tile set or grid-aligned, and not animated (single frame per prop).
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).

CONTENTS
- sprites/ — 24 trimmed PNGs, 8 px transparent padding on every side, named
  NN_name.png.
- atlas.png — all sprites in one sheet (984×1674).
- manifest.json — per sprite: file, size, suggested pivot, atlas_rect [x, y,
  w, h] (top-left origin), sha256.
- asset_index.csv — same data as a spreadsheet.
- previews/ — labelled contact sheets on dark and light backgrounds (1x and 2x
  nearest-neighbour).
- Example renders of these props placed in rooms built from the separate free
  Fantasy Dungeons Foundations tile pack (the floor/wall tiles are not
  included here):
- examples/02_prison_cells_furnished.png
- examples/02_prison_cells_furnished_2x.png
- source/source_sheet.png — the original generated sheet the sprites were cut
  from (alpha-cleaned).
- LICENSE.txt, README.txt.

SPRITES
  No.  name                         size (px)
  01   freestanding_iron_cell_gate  186×272
  02   prison_cot                   234×192
  03   guard_desk                   223×211
  04   guard_stool                  147×170
  05   iron_cage                    155×258
  06   water_bucket                 121×178
  07   chained_shackle_stand        168×241
  08   key_ring_on_tray             206×172
  09   bread_bowl                   193×143
  10   stone_latrine_pot            177×164
  11   rag_blanket                  241×171
  12   candle_stub_holder           163×167
  13   guard_lantern                135×221
  14   ironbound_chest              241×214
  15   wooden_meal_tray             246×170
  16   washbasin                    207×157
  17   rusty_chain_coil             225×168
  18   guard_weapon_rack            200×279
  19   barrel                       163×217
  20   wooden_stockade              223×222
  21   empty_storage_crate          210×199
  22   prison_ledger                208×186
  23   wall_clock                   178×233
  24   stool_with_folded_uniform    172×206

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
- 01 freestanding_iron_cell_gate: thin bars, many semi-transparent edge
  pixels.
- 16 washbasin and 06 water_bucket: similar vessels.
- 23 wall_clock: same wall clock idea as other bundles; unusual for a dungeon.
- 19 barrel: repeats the Dungeon Entrance barrel.
- Softest edges after cleanup (share of visible pixels that stay
  semi-transparent): 01 freestanding_iron_cell_gate (30%), 18
  guard_weapon_rack (23%), 07 chained_shackle_stand (22%), 23 wall_clock
  (20%).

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

PRISON CELLS (24 PROPS)
A cell gate, cots, shackles, a guard desk, cages, chains and a stockade.
Includes: freestanding iron cell gate, prison cot, guard desk, guard stool,
iron cage, water bucket, chained shackle stand, key ring on tray, bread bowl,
stone latrine pot, rag blanket, candle stub holder, guard lantern, ironbound
chest, wooden meal tray, washbasin, rusty chain coil, guard weapon rack,
barrel, wooden stockade, empty storage crate, prison ledger, wall clock, stool
with folded uniform.
Notes: 01 freestanding_iron_cell_gate: thin bars, many semi-transparent edge
pixels. 16 washbasin and 06 water_bucket: similar vessels. 23 wall_clock: same
wall clock idea as other bundles; unusual for a dungeon. 19 barrel: repeats
the Dungeon Entrance barrel.
Download: fantasy_dungeons_prison_cells_sprites_v1.0.zip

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
