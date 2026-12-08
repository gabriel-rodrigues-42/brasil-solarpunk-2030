# Art briefs (for Gemini in Antigravity)

These are copy-paste prompts for generating the new art. Each item lists the **exact file name, size and format** the game loads. Drop finished files into the given folder and tell Claude, who wires them in. From v5.0 on, the map framework falls back to tinted Map 1 art for any file that doesn't exist yet, so code never waits on art.

## Global style (paste at the top of every prompt)

> Game asset for a mobile top-down action roguelite, "Brasil Solarpunk 2030".
> - **View:** 3/4 top-down, the same angle as a classic isometric city builder.
> - **Line and shading:** bold dark outlines (#0d261e or near-black, 3–4 px at final size), cel-shaded comic style with 2–3 tone shading.
> - **Look:** crisp edges, no blur, no text, no watermark.
> - **Light:** a single soft light from the top-left.
> - **Background:** fully transparent (PNG alpha); the subject is centred with about 8% padding.
> - **Tone:** hopeful Brazilian solarpunk. Villains read as greedy and armoured, never as poor people or as any ethnic group.

## Technical rules

| Kind | Size | Format | Layout |
|---|---|---|---|
| Character / enemy sheet | **512×256** | PNG, alpha | **2 frames side by side, 256×256 each.** Frame 1 = walk/idle, frame 2 = attack pose. Same scale and same feet position in both. |
| Boss sheet | **640×320** | PNG, alpha | 2 frames of 320×320, same rules |
| Single sprite (building, prop, tree) | **220×220** (buildings), **128×128** (props) | PNG, alpha | One object, base touching the bottom 10% |
| Ground tile | **360×360** | JPG | **Seamless tiling on all 4 edges**, no objects that cross the border, no strong directional shadows |
| UI icon | **128×128** | PNG, alpha | Object only, chunky silhouette, readable at 24 px |

Matching style references in the repo:
- `public/assets/sprites/mercenary_sheet.png` (enemy sheet);
- `public/assets/sprites/building_grey.png` (building);
- `public/assets/icons/weapon_solar_pulse.png` (icon);
- `public/assets/tiles/tile_city_grey.jpg` (tile).

Attach 1–2 of them as image references in Antigravity.

---

## §0 Now: replace the 2 placeholder weapon icons

Folder: `public/assets/icons/`. When these land, Claude switches the `.svg` placeholders to the `.png` files.

| File | Prompt (after the global style) |
|---|---|
| `weapon_ciclovia_solar.png` (128²) | A sleek green bicycle riding on a glowing golden solar bike-lane stripe that curves behind it, with sun sparks along the stripe. Warm yellow and emerald. |
| `weapon_seed_bomb.png` (128²) | A round clay seed bomb, brown with golden seeds, cracking open as green sprouts and roots burst out of it, with a tiny leaf on top. |

---

## §1 Map 2: Amazon river capital (v5.1)

Folder: `public/assets/maps/river/`. Palette: mangrove green, river brown-teal, açaí purple, sunset orange.

| File | Size | Prompt |
|---|---|---|
| `tile_river_grey.jpg` | 360² JPG | Seamless ground: muddy riverside boardwalk planks and wet packed earth, rubbish, grey and polluted. |
| `tile_river_solar.jpg` | 360² JPG | The same layout, restored: clean planks, mangrove roots, small rain gardens, bright and living. |
| `building_palafita_grey.png` / `_solar.png` | 220² | A wooden stilt house over water: (grey) run-down, plastic roof; (solar) painted bright, solar panels, rooftop garden. |
| `building_market_grey.png` / `_solar.png` | 220² | A floating market stall boat: (grey) rusty; (solar) colourful awnings, açaí crates, fairy lights. |
| `prop_drain_garden.png` | 128² | A small round rain-garden basin with plants and a stone rim. |
| `enemy_grileiro_sheet.png` | 512×256 | A land-grabber thug in a straw hat and a flak vest, carrying a machete-like club (no blood). 2 frames: walk, swing. |
| `boss_river_1_sheet.png` | 640×320 | "O Dono da Balsa": a huge armoured boss in an orange life-vest over a suit, with a gold chain. 2 frames: walk, slam. |

(Map 2 bosses 2–3 and the extra enemies get briefs when v5.1 starts.)

---

## §2 Map 3: Amazônia em chamas (v5.2)

Folder: `public/assets/maps/fire/`. Palette: smoke orange, ember red and ash grey **→** recovering into deep forest green, with clear river blue.

**Tone guardrails:**
- Villains are machines, armed guards and rich financiers.
- **Never** draw Indigenous people or poor workers as enemies.
- Workers appear only as people being *freed*: tired, hopeful, with no weapons.

### Ground and world

| File | Size | Prompt |
|---|---|---|
| `tile_forest_burnt.jpg` | 360² JPG | Seamless: burnt forest floor, black ash, glowing ember specks, charred twigs, grey smoke stains. |
| `tile_forest_alive.jpg` | 360² JPG | The same layout recovered: rich forest floor, ferns, fallen leaves, moss, small saplings. |
| `tile_river_mercury.jpg` | 360² JPG | Seamless: murky grey-brown river water with an oily silver sheen (mercury pollution). |
| `tile_river_clean.jpg` | 360² JPG | The same water, clean: clear teal-blue with ripples. |
| `fire_cell_sheet.png` | 512×256 | Flames for one ground cell, seen from above at 3/4: 2 frames of a flickering fire patch, orange-yellow with a red core and little smoke. Loopable. |
| `ash_patch.png` | 128² | A smouldering ash patch with a few embers. |
| `tree_canopy_alive.png` / `tree_canopy_burnt.png` | 220² | A big Amazon tree (samaúma-like): (alive) lush canopy; (burnt) charred trunk, a few flames. |
| `camp_garimpo.png` | 220² | An illegal mining camp: a blue tarp shelter, a diesel pump, sluice boxes, a mud pit, oil drums, a small generator. Ugly and industrial. |
| `camp_destroyed.png` | 220² | The same camp dismantled: tarp torn down, the pump tipped over and covered in vines, with a sapling planted in front. |
| `dredge_raft.png` | 220² | A rusty dredge raft (balsa de garimpo) on the water: a pipe crane, an engine house, a dirty plume. |
| `worker_pen.png` | 128² | A makeshift wooden fence enclosure with a locked gate (where workers are held). |

### Enemies (512×256 sheets: walk + attack)

| File | Prompt |
|---|---|
| `enemy_escavadeira_sheet.png` | A yellow-and-rust tracked excavator driven aggressively, bucket raised. Frame 2: bucket slamming down, sparks. |
| `enemy_seguranca_sheet.png` | An armed security guard for the illegal camp: black tactical vest, cap, bandana mask, rifle (stylised, toy-like, not realistic). Frame 2: firing, with a muzzle flash. |
| `enemy_drone_sheet.png` | A matte-black quadcopter surveillance drone with a red eye camera. Frame 2: tilted, with a spotlight beam. |
| `plane_smuggler.png` (220², single) | A small single-engine bush plane, seen from above, dirty white with a gold stripe. Used for fly-overs. |

### Bosses (640×320 sheets: walk + attack)

| File | Prompt |
|---|---|
| `boss_atravessador_sheet.png` | "O Atravessador do Ouro": a sweaty heavyset gold broker in a cream linen suit, gold chains and dark glasses, carrying a briefcase spilling gold bars, with armoured shoulder pads. Frame 2: briefcase slam, gold coins flying. |
| `boss_patrao_fogo_sheet.png` | "O Patrão do Fogo": a towering boss in a fire-proof foundry suit with a flamethrower backpack and a smug grin, embers around him. Frame 2: spraying a line of flame. |
| `boss_barao_mercurio_sheet.png` | "O Barão do Mercúrio" (final): an elegant villain in a silver three-piece suit inside a mechanical exo-frame, dripping silver mercury, with a top hat. Frame 2: arms wide, silver poison splash. |

### Allies and reward

| File | Size | Prompt |
|---|---|---|
| `ally_brigadista_sheet.png` | 512×256 | A forest firefighter in a yellow fire suit and helmet with a backpack water pump. Hopeful and heroic. Frame 2: spraying water. |
| `worker_freed.png` | 128² | A tired but smiling worker in a muddy t-shirt and rubber boots, waving. Not a fighter. |
| `weapon_aviao_tanque.png` | 128² icon | A red-and-white water-bomber plane dropping a wide blue water curtain. |
| `proj_water_curtain.png` | 220² | A top-down wide band of falling water spray, white-blue, semi-transparent edges. |

### UI

| File | Size | Prompt |
|---|---|---|
| `icon_floresta_em_pe.png` | 128² | A single strong green tree inside a round badge, half the badge glowing green and half ember-orange (the "forest standing" meter icon). |
| `map_card_fire.png` | 640×360 PNG | A map-select card illustration: an Amazon horizon with smoke on one side and regrowing forest and a clear river on the other, and a federal task-force helicopter. No text. |
