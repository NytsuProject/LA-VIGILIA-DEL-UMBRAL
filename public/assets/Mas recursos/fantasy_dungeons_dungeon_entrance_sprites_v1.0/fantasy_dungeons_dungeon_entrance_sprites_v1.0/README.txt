PtDesigns — Dungeon Entrance v1.0

24 static 2D fantasy dungeon pixel-art props. An ironbound door, gargoyle,
braziers, weapon racks, chests, barrels and torches.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt) — free for personal and commercial use, no attribution required.

WHAT THESE ARE (AND ARE NOT)
- Individual transparent PNG props (RGBA), mixed sizes (106–244 px wide,
  154–293 px tall).
- Painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint.
- Not a tile set or grid-aligned, and not animated (single frame per prop).
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).

CONTENTS
- sprites/ — 24 trimmed PNGs, 8 px transparent padding on every side, named
  NN_name.png.
- atlas.png — all sprites in one sheet (976×1758).
- manifest.json — per sprite: file, size, suggested pivot, atlas_rect [x, y,
  w, h] (top-left origin), sha256.
- asset_index.csv — same data as a spreadsheet.
- previews/ — labelled contact sheets on dark and light backgrounds (1x and 2x
  nearest-neighbour).
- Example renders of these props placed in rooms built from the separate free
  Fantasy Dungeons Foundations tile pack (the floor/wall tiles are not
  included here):
- examples/01_dungeon_entrance_furnished.png
- examples/01_dungeon_entrance_furnished_2x.png
- source/source_sheet.png — the original generated sheet the sprites were cut
  from (alpha-cleaned).
- LICENSE.txt, README.txt.

SPRITES
  No.  name                              size (px)
  01   ironbound_entrance_door_on_frame  199×293
  02   stone_gargoyle_statue             199×283
  03   weapon_rack                       216×275
  04   oak_supply_table                  244×221
  05   wooden_bench                      202×164
  06   iron_brazier                      147×216
  07   torch_stand                       106×250
  08   rope_coil                         179×169
  09   adventurer_backpack               205×224
  10   travel_chest                      210×196
  11   barrel                            162×214
  12   water_bucket                      155×209
  13   pickaxe_on_small_base             179×229
  14   shovel_on_small_base              176×240
  15   iron_lantern                      117×202
  16   map_lectern                       225×236
  17   stone_marker                      177×223
  18   discarded_helmet                  163×154
  19   shield_on_stand                   196×227
  20   spear_rack                        197×242
  21   supply_sack                       168×201
  22   wooden_ladder                     156×227
  23   broken_cart_wheel                 204×182
  24   ancient_urn                       166×220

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
- 13 pickaxe_on_small_base and 14 shovel_on_small_base: thin handles with soft
  edges.
- 11 barrel and 06 iron_brazier: generic; barrels repeat across packs.
- 18 discarded_helmet is close to Treasure Vault ceremonial_helmet.
- Softest edges after cleanup (share of visible pixels that stay
  semi-transparent): 07 torch_stand (33%), 20 spear_rack (28%), 22
  wooden_ladder (27%), 23 broken_cart_wheel (26%).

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

DUNGEON ENTRANCE (24 PROPS)
An ironbound door, gargoyle, braziers, weapon racks, chests, barrels and
torches.
Includes: ironbound entrance door on frame, stone gargoyle statue, weapon
rack, oak supply table, wooden bench, iron brazier, torch stand, rope coil,
adventurer backpack, travel chest, barrel, water bucket, pickaxe on small
base, shovel on small base, iron lantern, map lectern, stone marker, discarded
helmet, shield on stand, spear rack, supply sack, wooden ladder, broken cart
wheel, ancient urn.
Notes: 13 pickaxe_on_small_base and 14 shovel_on_small_base: thin handles with
soft edges. 11 barrel and 06 iron_brazier: generic; barrels repeat across
packs. 18 discarded_helmet is close to Treasure Vault ceremonial_helmet.
Download: fantasy_dungeons_dungeon_entrance_sprites_v1.0.zip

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
