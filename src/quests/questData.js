// Quest definitions. Steps are interpreted by QuestManager.
export const QUESTS = {
  restaurant_intro: {
    title: 'Burrito Apprentice', giver: 'tony', reward: 50,
    desc: "Taco Tony needs help on the line. Finish one shift at Tony's Burritos.",
    steps: [{ type: 'shift', label: "Work a shift at Tony's (E at the prep station)" }],
  },
  delivery_maya: {
    title: 'Special Delivery', giver: 'maya', reward: 150, timeLimit: 130,
    desc: 'Rush a mystery package across town to Zoe at the Space Needle.',
    steps: [{ type: 'deliverNpc', npc: 'zoe', item: 'package', label: 'Deliver the package to Zoe at the Space Needle' }],
  },
  courier: {
    title: 'Courier Run', giver: 'maya', repeatable: true, requires: 'delivery_maya',
    desc: "Maya's rush jobs. Get there before the clock runs out.",
    steps: [{ type: 'goto', item: 'package', label: 'Deliver to {dest}', radius: 5 }],
  },
  lost_backpack: {
    title: 'Lost Backpack', giver: 'jayden', reward: 200,
    desc: "Jayden lost his backpack somewhere in the city. Search the marked area.",
    steps: [
      { type: 'search', item: 'backpack', label: "Search the area for Jayden's backpack" },
      { type: 'talk', npc: 'jayden', label: 'Return the backpack to Jayden' },
    ],
  },
  dirt_challenge: {
    title: 'Dirt Park Challenge', giver: 'rex', reward: 300, repeatReward: 75, repeatable: true, timeLimit: 95,
    desc: 'Hit every checkpoint in the Cascade Dirt Park on your bike before time runs out.',
    steps: [{ type: 'rings', label: 'Ride through all the checkpoints', requireBike: true }],
  },
  burrito_rush: {
    title: 'Burrito Rush', giver: 'tony', reward: 80, requires: 'restaurant_intro', timeLimit: 210, repeatable: true, repeatReward: 40,
    desc: 'Deliver hot burritos to three hungry customers around the neighbourhood.',
    steps: [{ type: 'multiDeliver', count: 3, item: 'burrito', label: 'Deliver burritos ({n} left)' }],
  },
  explorer: {
    title: 'City Explorer', giver: 'zoe', reward: 250,
    desc: 'Zoe wants a local guide. Discover 6 of Seattle\'s landmarks, then report back.',
    steps: [
      { type: 'landmarks', count: 6, label: 'Discover landmarks ({n}/6)' },
      { type: 'talk', npc: 'zoe', label: 'Tell Zoe about your adventures' },
    ],
  },
  hat_thief: {
    title: 'Hat Thief', giver: 'lou', reward: 175,
    desc: "A seagull stole Captain Lou's lucky hat! Chase it down along the waterfront.",
    steps: [
      { type: 'chase', item: 'hat', label: 'Catch the seagull when it lands' },
      { type: 'talk', npc: 'lou', label: 'Return the hat to Captain Lou' },
    ],
  },
  fruit_favor: {
    title: "Rosa's Runaway Fruit", giver: 'rosa', reward: 120,
    desc: "Grandma Rosa's fruit crates rolled away. Bring all four back to her stall.",
    steps: [
      { type: 'collect', item: 'crate', label: 'Collect fruit crates ({n}/4)' },
      { type: 'talk', npc: 'rosa', label: 'Bring the crates back to Rosa' },
    ],
  },
};

export const COURIER_DESTS = [
  { name: 'Space Needle Plaza', x: 52, z: -196 },
  { name: 'the Lumen Field Gate', x: -80, z: 187.5 },
  { name: 'the Ferry Terminal', x: -172, z: 136 },
  { name: 'the Dirt Park Gate', x: 230, z: -124.5 },
  { name: 'Rain City Moto', x: 160, z: 70 },
  { name: 'the North Shore Lighthouse', x: -150, z: -322 },
  { name: 'Hilltop Park', x: 40, z: 127.5 },
  { name: 'the Gas & Go', x: 212, z: 67 },
  { name: 'the Pop Museum', x: 100, z: -196 },
  { name: 'Wrench Bros Repair', x: 214, z: 127 },
  { name: 'the Aquarium', x: -190, z: 66 },
];

export const DIRT_RINGS = [
  [232, -142, 1.6], [232, -168, 4.2], [232, -197, 1.6], [212, -233, 1.6], [250, -233, 1.9],
  [276, -256, 1.9], [305, -256, 1.7], [262, -212, 1.6], [260, -181, 1.7], [258, -150, 1.6], [232, -137, 1.6],
];

export const BACKPACK_SPOTS = [
  { x: 58, z: 170, area: 'Hilltop Park' },
  { x: -70, z: -92, area: 'the Market alleys' },
  { x: -246, z: -74, area: 'the waterfront piers' },
  { x: 110, z: -230, area: 'Seattle Center' },
];

export const CRATE_SPOTS = [[-57.5, -100], [-70, -67.5], [-42.5, -85], [-65, -52.5]];

export const GULL_PERCHES = [[-172, 100], [-176, 40], [-170, -22], [-176, -64], [-150, -118], [-176, -170], [-168, -232], [-176, -140], [-168, 12], [-176, 72]];

// Golden Raindrop collectibles: [x, z, yAbs|null]
export const COLLECTIBLES = [
  [40, -202, 'needleDeck'], [160, 30, 'garageTop'], [-247, -14, 1.4], [-238, 138, 1.4], [305, -256, 'mesa'],
  [260, -181, null], [219, -262, null], [-80, -92, null], [-168, -328, null], [60, -312, null],
  [50, 162, null], [-80, 210, null], [104, 214, null], [240, 96, null], [-128, -30, null],
  [85, -196, null], [319, 210, null], [0, 282, null], [-240, 64, 1.4], [150, -315, null],
];
