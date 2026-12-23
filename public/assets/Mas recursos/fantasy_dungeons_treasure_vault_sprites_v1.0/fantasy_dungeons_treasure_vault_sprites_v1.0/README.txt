PtDesigns — Treasure Vault v1.0

24 static 2D fantasy dungeon pixel-art props. Treasure chests, coin piles, a
crown, gems, ornate weapons, orbs and statues.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt) — free for personal and commercial use, no attribution required.

WHAT THESE ARE (AND ARE NOT)
- Individual transparent PNG props (RGBA), mixed sizes (112–209 px wide,
  130–222 px tall).
- Painted pixel-art style with soft, anti-aliased edges and an
  isometric-inspired viewpoint.
- Not a tile set or grid-aligned, and not animated (single frame per prop).
- Every prop was generated at roughly the same pixel size, so relative scale
  is not coordinated: small items are as large as furniture. Scale individual
  props down in-engine (the furnished example does this).

CONTENTS
- sprites/ — 24 trimmed PNGs, 8 px transparent padding on every side, named
  NN_name.png.
- atlas.png — all sprites in one sheet (836×1332).
- manifest.json — per sprite: file, size, suggested pivot, atlas_rect [x, y,
  w, h] (top-left origin), sha256.
- asset_index.csv — same data as a spreadsheet.
- previews/ — labelled contact sheets on dark and light backgrounds (1x and 2x
  nearest-neighbour).
- Example renders of these props placed in rooms built from the separate free
  Fantasy Dungeons Foundations tile pack (the floor/wall tiles are not
  included here):
- examples/03_treasure_vault_furnished.png
- examples/03_treasure_vault_furnished_2x.png
- source/source_sheet.png — the original generated sheet the sprites were cut
  from (alpha-cleaned).
- LICENSE.txt, README.txt.

SPRITES
  No.  name                      size (px)
  01   open_treasure_chest       167×192
  02   closed_iron_strongbox     163×163
  03   ornate_stone_pedestal     122×186
  04   treasure_display_cabinet  141×210
  05   gold_coin_pile            163×140
  06   silver_ingot_stack        169×137
  07   jeweled_crown_on_cushion  189×171
  08   gem_bowl                  155×146
  09   ornate_chalice            112×164
  10   silver_platter            192×130
  11   ancient_amphora           129×189
  12   rolled_tapestry           189×150
  13   jeweled_sword_on_stand    209×156
  14   golden_shield_on_stand    158×186
  15   pearl_necklace_on_bust    144×168
  16   locked_document_case      177×146
  17   crystal_orb_on_stand      147×174
  18   brass_balance_scale       190×182
  19   ceremonial_helmet         149×178
  20   carved_ivory_box          177×154
  21   dragon_egg_on_cushion     190×183
  22   scroll_tube_bundle        165×147
  23   golden_candelabrum        146×208
  24   marble_statue             115×222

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
- 05 gold_coin_pile, 08 gem_bowl: busy sparkle pixels at 1x.
- 24 marble_statue: large but scaled like small items.
- 12 rolled_tapestry: simple shape.
- Softest edges after cleanup (share of visible pixels that stay
  semi-transparent): 18 brass_balance_scale (34%), 23 golden_candelabrum
  (33%), 13 jeweled_sword_on_stand (18%), 09 ornate_chalice (15%).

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

TREASURE VAULT (24 PROPS)
Treasure chests, coin piles, a crown, gems, ornate weapons, orbs and statues.
Includes: open treasure chest, closed iron strongbox, ornate stone pedestal,
treasure display cabinet, gold coin pile, silver ingot stack, jeweled crown on
cushion, gem bowl, ornate chalice, silver platter, ancient amphora, rolled
tapestry, jeweled sword on stand, golden shield on stand, pearl necklace on
bust, locked document case, crystal orb on stand, brass balance scale,
ceremonial helmet, carved ivory box, dragon egg on cushion, scroll tube
bundle, golden candelabrum, marble statue.
Notes: 05 gold_coin_pile, 08 gem_bowl: busy sparkle pixels at 1x. 24
marble_statue: large but scaled like small items. 12 rolled_tapestry: simple
shape.
Download: fantasy_dungeons_treasure_vault_sprites_v1.0.zip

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
