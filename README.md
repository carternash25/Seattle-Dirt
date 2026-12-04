# Seattle Dirt Life

A third-person, open-world dirt-bike game in a pixel-cartoon miniature Seattle. Ride bikes around the Space Needle, Pike Place Market, the waterfront and the hills. You can also:

- Work shifts at Tony's Burritos.
- Run missions for the locals.
- Buy and customise bikes.
- Hunt for Golden Raindrops.

It runs in a web browser and uses three.js. All 3D models, animations, music and sound effects are generated in code, so there's nothing to install or build.

---

## How to run

The game uses ES modules, so it has to be served over `http://`. Opening `index.html` directly as a file won't work.

**Easiest (macOS):** double-click **`play.command`** in Finder. It starts a small local server and opens the game in your browser. The first time, macOS may ask you to allow it: right-click → Open.

**From a terminal:**

```bash
cd seattle-dirt-life
perl serve.pl 8080
```

Then open <http://localhost:8080>. Any other static server works too, for example:

- `python3 -m http.server 8080`
- `npx serve`
- VS Code "Live Server"

You need an internet connection the first time. three.js and the pixel fonts load from a CDN.

Works in current Chrome, Edge, Firefox and Safari. A gamepad is supported.

---

## Controls

| On foot | | On a bike | |
|---|---|---|---|
| W / S | Walk forward / back up | W / S | Throttle / brake (and reverse) |
| A / D | Turn | A / D | Steer and lean |
| Shift / Space | Sprint / jump | Space | Hop (time it at a ramp lip for big air) |
| E | Interact / talk / ride | Shift | Boost |
| V | First-person camera | Ctrl or Q | Wheelie (hold) |
| Scroll wheel | Zoom camera in / out | E | Get off (when slow) |
| | | H | Horn |
| | | Z or 1 | Superman (in the air) |
| | | X or 2 | Can-Can (in the air) |
| | | R or 3 | Backflip (in the air, needs a ramp) |
| | | F or 4 | 360 spin (in the air) |

Tricks work in the air. Press a trick key as you take off or mid-jump, and press another during a trick to chain a combo. Land before a trick is nearly finished and you bail.

**Menus**

- **M:** map
- **Tab / I:** inventory
- **G:** garage
- **J:** journal
- **C:** call your bike
- **Esc:** pause
- **1–4:** choose a dialogue option

**In Tony's kitchen**

- **T / B:** tortilla or bowl
- **1–0, `-`, `=`:** ingredients
- **F:** soda
- **Space:** wrap
- **Enter:** serve
- **Backspace:** trash the order
- **Z / X / C:** pick which customer to serve
- **Esc:** end the shift

You can also click every button in the kitchen.

**Gamepad**

- **Left stick:** move / steer
- **RT / LT:** throttle / brake
- **A:** jump
- **X:** interact
- **LB / RB:** boost
- **B:** wheelie
- **D-pad up / down:** Superman / Can-Can
- **R3 / D-pad right:** Backflip / 360
- **Y:** call your bike
- **Start:** pause
- **Back:** map

The camera always follows behind your character or bike, facing wherever you go. There is no mouse camera control.

---

## What's in the game

**City**

- Four districts: Downtown, Market, Waterfront and Residential.
- Landmarks:
  - The Space Needle, with an elevator up to a walkable observation deck.
  - Pike Place Market, with its neon sign and stalls.
  - The Great Wheel, the aquarium and the ferry terminal.
  - Five piers, a lighthouse and the Pop Museum.
  - Lumen Field, a soccer stadium (see below).
  - Billboards around the city showing the project's own concept art.
  - Hilltop Park, with skate ramps.
- Other places:
  - A parking garage with a rooftop kicker.
  - A ship canal crossed by two bridges.
  - The Cascade Dirt Park, with kickers, a tabletop, whoops, a mesa and a big gap.
- Traffic with working lights, pedestrians who react to you, and boats and a ferry on the bay.

**Player**

- A procedurally animated character with walk, run, jump, ride, crash/ragdoll, get-up, talk, celebrate and other poses.
- Facial expressions.
- A gaze system: head and eyes track NPCs, points of interest and where the camera is looking.

**Camera**

- Third-person camera that always follows behind you (no mouse control), with wall collision, speed-based field of view, shake and boost effects.
- First-person mode on V.
- Cinematic cameras for dialogue, the kitchen and the showroom.

**Bikes**

- Six bikes, each with five stats:

  | Bike | Price |
  |---|---|
  | Puddle Jumper | free |
  | Rain City 250 | $450 |
  | Sound Shredder | $1,000 |
  | Cascade Crusher | $1,900 |
  | Rainier Rocket | $3,200 |
  | Emerald Phantom | $5,000 |

- Riding physics: suspension, lean, wheelies, jumps and ramp launches, landings, crashes, boost, damage and splashing into water.
- Stunt cash for big air and long wheelies.
- Air tricks (Superman, Can-Can, Backflip, 360) with combo multipliers, a trick bar on screen while riding, and bails for unfinished tricks.

**Tony's Burritos**

- Customers walk in, queue up and say their order out loud. Order tickets also show what they want.
- Each customer has a patience timer.
- You assemble each order: base, up to 12 ingredients, wrap, optional soda, then serve.
- Pay depends on accuracy and speed, and fast, accurate orders earn tips.
- Six difficulty levels add bowls, drinks, bigger orders, less patience and up to three customers at once.
- Each shift ends with a summary, a star rating and a chance to level up.

**Rain City Moto**

- Bikes rotate on turntable podiums.
- Compare stats against your current bike, buy, or take a 60-second test ride.
- Customise main and trim paint.
- Accessories: flame decals, neon underglow, gold rims and race plates.

**Missions** (from NPCs with a **!** above them)

- Burrito Apprentice: Tony's job.
- Special Delivery, then repeatable Courier Runs: timed deliveries.
- Lost Backpack: search an area.
- Dirt Park Challenge: timed checkpoint run.
- Burrito Rush: food delivery.
- City Explorer: discover landmarks.
- Hat Thief: chase a seagull.
- Rosa's Runaway Fruit: an NPC favour.

**Collectibles and discovery**

- 20 Golden Raindrops, hidden on rooftops, piers and the mesa.
- Landmark and district discovery bonuses.

**Map**

- The minimap rotates with the camera and zooms out at speed.
- The full map supports panning, zooming and filters.
- Click to set a waypoint. Right-click to drop or remove your own markers.
- GPS route along the roads.
- A 3D beacon and an on-screen or edge-of-screen arrow point to your target.

**Shops**

- Gas & Go sells energy soda and repair kits.
- Wrench Bros repairs your bike.
- Your home door saves the game.

**Audio**

- Synthesized 80s-arcade sound effects and an engine sound tied to RPM.
- Theme song "Emerald City Throttle": an original 60-second, 120 BPM 80s arcade track (intro, verse, pre-chorus, chorus, bridge, outro) that loops seamlessly. The score is in `src/audio/themeSong.js`; edit the note tokens to change the melody.
- Separate volume sliders.

**Menus**

- Title screen and character creator (presets Jax and Rio, plus skin, hair, clothes, shirt art and cap).
- Pause, settings, controls and credits.
- Inventory, garage, journal and stats tabs.
- Loading screen.

**Saving**

- Saves to `localStorage`: automatically every 60 s and on key events, manually from the pause menu or your home door, and when the tab closes.
- Settings are saved separately.
- **Settings → Reset save data** wipes the save.

---

## Project layout

```
seattle-dirt-life/
  index.html            entry page (import map → three.js)
  serve.pl / play.command   tiny local web server
  public/
    references/         the original concept images, renamed
    assets/ui           title-bg.jpg, overview.jpg, portrait.png
    assets/food         ingredient + menu sprites used by the kitchen UI
    assets/{characters,motorcycles,npcs,buildings,restaurant,city-props,animations,audio}  drop-in folders for future art
  src/
    main.js             Game: renderer, loop, input routing, interactions, bike events, shops
    core/               EventBus, Input (keyboard/mouse/gamepad), utils
    world/              layout (city plan), WorldBuilder, Landmarks, Interiors, Collision, Traffic, Particles, textures, materials
    player/             CharacterModel (rig + poses + gaze + expressions), PlayerController
    camera/             CameraController
    vehicles/           bikeData, BikeModel, MotorcycleController, VehicleManager
    npcs/               NPCManager, DialogueSystem, dialogueData
    quests/             questData, QuestManager
    restaurant/         RestaurantManager
    economy/            EconomyManager, Dealership
    map/                MapManager
    inventory/          Inventory
    save/               SaveManager
    interface/          UIManager, styles.css
```

### How the systems fit together

- **`Game`** (in `main.js`) owns every manager and runs one loop: input → interactions → player → vehicles → NPCs → traffic → quests → restaurant → dealership → world animation → particles → map → save → camera → UI → render.
- **`world/layout.js`** is the single source of truth for the city: roads, blocks, districts, points of interest, water and height. The 3D world, collision, traffic graph, NPC sidewalks, GPS and map image are all generated from it.
- **`CollisionWorld`** combines a terrain height field with box and ramp volumes in a spatial hash. One step-height rule covers curbs, ramps, rooftops, piers and bridges. Cars, people and bikes are dynamic circles.
- Systems talk through the **`EventBus`** (`mounted`, `dismounted`, `shiftComplete`, `questComplete`, …) and small public methods such as `economy.add/spend`, `inventory.add/remove`, `map.setWaypoint`, `ui.toast/banner/bubble`.
- **`UIManager.setMode()`** decides what's paused and when the cursor is free. The modes are title, play, dialogue, shift, dealer, map, menu, pause and so on.

### Replacing art

The game is fully procedural, but the UI already loads images from `public/assets/`. To restyle it:

- Swap `ui/title-bg.jpg` (title screen) or `ui/portrait.png` (character-select portrait).
- Swap any `food/*.png` (kitchen buttons, tickets and plate). Use the same file names.
- To use real 3D models, load a `.glb` with three.js's `GLTFLoader` from `public/assets/motorcycles` or `characters`. Attach it under `BikeModel.body` or `CharacterModel.root`, and keep the controllers as they are.

### Tips

- New here? Walk to your yellow bike (E), then follow the pink waypoint to Tony's to earn your first cash.
- Hit SPACE at the top of a ramp for bigger air. Air time over 1 second pays stunt cash.
- Press **C** to call your bike to you from anywhere.
- `window.__game` exposes the running game in the browser console for debugging.

## New: stadium, races, clothes and music

**Lumen Field (soccer)**

- The Seattle Orcas play the Portland Beavers non-stop: kickoffs, saves, goals, half time and full time, then a new match.
- The stands are packed with fans. Orcas fans jump and cheer when the Orcas score; the Beavers end groans when they concede.
- Walk in through the north gate and press **E** to take a seat. A broadcast camera follows the ball. Press **E** or **Esc** to stand up.
- An 80s arcade stadium anthem plays only while you're inside the arena.

**Dirt bike races (Cascade Dirt Park)**

- Ride up to the **RACES $$$** board and press **E**. You can pick a race or say "Not today".
- Rookie Cup ($25 entry, win $120), Pro Series ($75, win $350) and Champion's Run ($200, win $900, 3 laps).
- Three rivals race the same checkpoints. 1st, 2nd and 3rd all pay out. Leaving the park forfeits the race.
- An 80s arcade racing theme plays during the race.

**Clothes**

- **Emerald Threads** (on the map with a 👕 icon) sells shirt colours, shirt art (Orcas crest, Space Needle, race checkers and more), pants, shoes, caps and salon hairstyles.
- You only pay for things you don't own yet. Everything you buy can be swapped for free from the **wardrobe** beside your front door.

**Music**

- The city plays a rotating playlist: the Seattle Dirt Life theme, Puget Sound Cruise, Rain City Nights and Ferry Boat Funk. A toast shows each new song.
- Working a shift at Tony's switches to an 80s arcade work theme. The stadium and races have their own themes. The city music comes back as soon as you leave.

## New: Seattle open-world expansion

Everything below plugs into the existing money, inventory, map and save systems. Nothing that was already in the game was removed.

**Time of day**

- A clock in the top-left counts game time (one real second = one game minute). Days roll over and drive fish bite times, daily market prices and people's routines. Lighting is unchanged.

**Tacoma and Interstate 5**

- Ride south on **Interstate 5** (the wide freeway on the east edge of the map) to reach **Tacoma**: downtown towers, Union Station, the **Tacoma Dome**, Hilltop houses and the Ruston Way waterfront on Commencement Bay.
- Exit 142 leads to the motocross park. Tacoma's streets all connect to I-5.

**Ferries**

- **MV Tacoma** runs between Colman Dock (Seattle) and Ruston Way (Tacoma). **MV Kitsap** runs between Colman Dock and Shilshole (North Shore).
- Ride or walk onto the dock and press **E** to buy a ticket ($8, plus $6 for your bike) when the boat is in. If it's out, press **E** to wait for it. Hold **Space** on board to speed up the crossing. Ferry routes show on the map.

**Fishing**

- Fishing piers: **Elliott Bay Fishing Pier** (Seattle, next to the ferry terminal) and **Ruston Fishing Pier** (Tacoma). Each has a bait & tackle shop selling three rods, braided line, a tackle box and four baits.
- Press **E** at a rod holder. Hold and release **Space** to cast (longer casts find bigger fish). When the bobber dives, press **Space** to hook. Then hold **Space** to reel and let go before the line tension hits the red. **1-4** changes bait and **E** stops.
- 12 species: herring, flounder, sculpin, rockfish, night squid, pink, coho and chinook salmon, lingcod, Tacoma halibut, the odd boot, and the legendary Ghost Chinook. Each has its own bait, time of day, location and rod requirements.

**Pike Place Market**

- The main arcade is now a walk-in hall with vendors: tea & coffee, flowers, produce, a bakery (food items refill your boost), Sound Crafts (home decor) and **Pike Fish Co.**
- Sell your catch to Big Mike at **today's prices**: every day one "catch of the day" pays extra, and the fish fly across the counter.
- Rent the empty stall ($20 a day) to sell fish straight to shoppers. Press **1** to take an offer, **2** to haggle (risky) or **3** to pass.
- Shoppers browse the aisle and step around you.

**Your house**

- Walk in through the front door. Inside, press **E** to **decorate**: 24 furniture pieces across 10 spots, 7 wall paints and 5 floors. You pay once, then swap for free.
- You can also **sleep** until 7 AM, grab free snacks from the fridge (once you have a kitchen) and put Pike Place decor and gifts on the shelf. The trophy shelf shows your race wins.
- The **garage** has three bike bays. Ride in and press **E** to park, or tow a bike home from the garage menu. The tool bench upgrade repairs stored bikes.
- Furniture, paint, decor and garage upgrades are all saved.

**Neighbours without a home**

- Six people live on the streets, each with their own personality, story and daily routine:
  - Walt, a retired fisherman, on the waterfront.
  - Jazz, a busker, at Pike Place.
  - Marcus, an ex-mechanic, in SoDo.
  - Dee, a chalk artist, downtown.
  - Benny, saving for a bus ticket home, in downtown Tacoma.
  - Professor Lin, in Tacoma.
- They walk the sidewalks between their spots and sleep at night.
- Talk to them, give a few dollars or food, and hear more of their story as your friendship grows.
- Friends help you in their own way: fishing tips, a song that refills your boost, free bike tune-ups, gifts for your decor shelf, and the legend of the Ghost Chinook.
- Helping Benny buy his ticket sends him home.

**Puget Sound MX Park**

- A full motocross track off I-5 with:
  - tabletops, a step-up, whoops and rhythm rollers;
  - hay-bale berms and a starting gate with drop bars;
  - two grandstands of cheering fans and a race office;
  - a live leaderboard.
- Race classes against five AI riders with lap timing: Novice 125 ($40), Intermediate 250 ($120) and Pro 450 Main Event ($300). Top 3 are paid, and winners add a trophy to their home shelf. Win all three for a champion bonus.
- **Hot Lap** is a free solo time trial for the fastest lap on the board. The track is open for free riding any time.

**New code**

| Area | File |
| --- | --- |
| Game clock | `src/core/WorldClock.js` |
| Shop/list panel | `src/interface/Panel.js` |
| Ferries | `src/transport/FerrySystem.js` |
| Fishing | `src/fishing/` |
| Pike Place interior | `src/market/PikeMarket.js` |
| House and garage | `src/housing/PlayerHome.js` |
| Street residents | `src/npcs/StreetFolks.js` |
| Motocross | `src/sports/Motocross.js` |
| Tacoma, I-5 and piers | `src/world/Tacoma.js` |
