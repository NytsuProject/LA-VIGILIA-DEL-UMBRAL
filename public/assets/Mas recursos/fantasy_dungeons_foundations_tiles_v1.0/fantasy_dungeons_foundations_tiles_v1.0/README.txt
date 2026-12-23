PtDesigns — Fantasy Dungeons Foundations v1.0

51 modular isometric pixel-art architecture pieces (floors, ground, walls,
doors, windows, edges and fences) on a fixed 128×64 isometric floor grid.
Built as the room shell for the PtDesigns Fantasy Dungeons sprite packs —
Dungeon Entrance, Prison Cells, Treasure Vault, Arcane Laboratory and Ancient
Crypt — but usable on its own.

Designed by PtDesigns, Packaged with AI tools. Released under CC0 1.0 (see
LICENSE.txt): free for personal and commercial use, modification and
redistribution, no attribution required.

INCLUDED

- tiles/ — 51 transparent RGBA PNGs, every one on the same 132×196 canvas with
  the same origin:
  - 24 floor/ground tiles: 6 materials × clean / aged / cracked / stained
  - 6 plain walls: 3 materials × u / v
  - 8 special walls: doorway, window, half-height, archway × u / v
  - 8 fixtures/edges: closed door, window fixture, foundation edge, door
    threshold × u / v
  - 1 corner pilaster
  - 4 fence pieces: fence and gate × u / v
- Materials in this pack:
  - floor_timber_* = dark oak planks
  - floor_stone_* = dungeon stone slabs
  - floor_tile_* = engraved stone floor tiles
  - floor_grass_* = mossy grass
  - floor_earth_* = cave earth
  - floor_paving_* = aged cobblestone paving
  - wall_primary_* = rough gray stone masonry, wall_accent_* = muted emerald
    ornamental wall tiles, wall_panel_* = dark oak vertical paneling
- atlas.png — all 51 pieces in a 7×8 grid of 132×196 cells (924×1568; unused
  cells transparent). Exact rects in manifest.json (atlas_rect = [x, y, w, h],
  top-left origin).
- manifest.json — per piece: file, category, orientation, origin, atlas rect,
  sha256; plus the placement formula.
- MATERIALS.json — which source material each slot uses.
- asset_index.csv — the same data as a spreadsheet.
- previews/ — labelled piece sheets (dark/light, 1x and 2x), a 2×2 join test,
  a 6×6 join test (1x/2x) mixing all six floor materials, and a fence/gate
  test.
- examples/ — five furnished example scenes (dungeon entrance, prison cells,
  treasure vault, arcane laboratory, ancient crypt; 1x and 2x), the matching
  empty sets, and *_layout.json files listing every tile and prop placement.
- source/materials.png — the AI-generated material board the textures were
  sampled from.
- LICENSE.txt, README.txt.

The loose prop sprites seen in the example scenes are not in this download;
they are in the five separate free PtDesigns Fantasy Dungeons sprite packs
named in each layout file (prop_pack).

PLACEMENT FORMULA

Every piece uses a 132×196 canvas whose world origin is pixel (66,130). The
floor diamond's corners are (66,130), (130,162), (66,194), (2,162). Wall
height is 128 px.

For a piece at map position (u, v), with (origin_x, origin_y) the screen
position of map cell (0,0):

    screen_x   = origin_x + 64 * (u - v)
    screen_y   = origin_y + 32 * (u + v)
    image_left = screen_x - 66
    image_top  = screen_y - 130

- Floors: place at each (u, v) cell.
- u walls run along the +u edge of a cell (toward screen-right/down). A back
  wall along the top-right is wall_*_u at (k, 0).
- v walls run along the +v edge (toward screen-left/down). A back wall along
  the top-left is wall_*_v at (0, k).
- door_closed_*, window_fixture_* and door_threshold_* share the wall origin,
  so place them at the same (u, v) as the doorway / wall they belong to.
- corner_pilaster at the shared back corner (e.g. (0, 0)) hides the wall join.
- Foundation edges go along the open front boundary: foundation_edge_u at (k,
  N) and foundation_edge_v at (N, k) for an N×N room.
- Fences and gates use the same u/v edge rules as walls.

Draw order: floors (back to front), then back walls, fences and fixtures, then
props sorted by ground-contact depth (u + v). Rooms with front walls need your
own occlusion/layer rules.

GODOT 4

Tested in Godot 4.7.2 (Compatibility renderer): all 51 tiles and the atlas
import without errors, atlas rects match the individual tiles, and a 6×6 demo
room was built from Sprite2D nodes with the formula above.

- Set Project Settings → Rendering → Textures → Default Texture Filter =
  Nearest. Leave mipmaps off.
- Sprite2D: centered = false, offset = Vector2(-66, -130), position =
  Vector2(screen_x, screen_y).
- Atlas: AtlasTexture with atlas = atlas.png and region = Rect2(atlas_rect).
- Scale by whole numbers (2x, 3x) for the crispest look.

HONEST LIMITATIONS

- The grid geometry and endpoints are exact (verified: no gaps along 6-piece
  wall runs, fence runs, or a 6×6 mixed-material floor), but the textures are
  decorative.
- No autotile rules, terrain sets or TileSet resource are included; these are
  plain PNG pieces you place yourself.
- Material slot names are generic and shared across PtDesigns Foundations
  packs; in this pack: floor_timber = dark oak planks; floor_stone = dungeon
  stone slabs; floor_tile = engraved stone floor tiles; floor_grass = mossy
  grass; floor_earth = cave earth; floor_paving = aged cobblestone paving.
- Every floor tile has a thin dark outline, so the grid stays visible;
  material patterns are not edge-seamless and repeat identically per tile.
- clean / aged / cracked / stained floor variants are subtle.
- Special walls (doorway, window, half-height, archway) only come in the
  primary wall material (rough gray stone masonry).
- corner_pilaster, door_threshold and foundation_edge trim use one fixed
  colour that may not match every wall material.
- garden_gate differs from garden_fence only slightly; window_fixture_*
  duplicates the window in wall_window_*.
- Prop scales in the example scenes were chosen by eye; prop sprites are not
  calibrated to this grid.
- Ancient Crypt example layout: prop file references updated after the sprite
  pack's 21–23 label fix.
- Static raster art only: no animation, collision shapes, 3D models or engine
  project.

QC FOR V1.0
- Every tile checked: RGBA, 132×196, shared origin, no alpha haze or stray
  pixels, atlas rects match pixel-for-pixel (no tile changes were needed).
- Join tests: 0 gaps on wall runs, fence/gate runs and a 6×6 mixed floor.
- Example scenes re-rendered with the cleaned v1.0 prop sprites; stray
  temporary files from the export left out.
- The bundled custom permission text was replaced with CC0 1.0.

CREDITS

Designed by PtDesigns, Packaged with AI tools.


NOTES AND DETAILS FROM THE STORE PAGE

FANTASY DUNGEONS FOUNDATIONS (51 TILES)
Isometric 128x64 tiles in a 132x196 canvas with a shared anchor: 24 floor
tiles (6 materials x clean / aged / cracked / stained), 14 walls (primary,
accent, panel, doorway, window, half-height and archway, each in u and v
orientation), plus doors, window fixtures, door thresholds, foundation edges,
garden fences and gates, and a corner pilaster. Includes 5 example room
layouts (JSON) and previews. The props in the example scenes come from the
five packs above and are not included in the Foundations zip.
Materials in this theme: floor_timber = dark oak planks; floor_stone = dungeon
stone slabs; floor_tile = engraved stone floor tiles; floor_grass = mossy
grass; floor_earth = cave earth; floor_paving = aged cobblestone paving.
Download: fantasy_dungeons_foundations_tiles_v1.0.zip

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
