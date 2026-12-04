// Dirt bike catalogue. speed = top speed (m/s), accel (m/s²), handling (rad/s turn),
// jump (m/s launch), brake (m/s²). Prices in Dirt Dollars.
export const BIKES = [
  { id: 'puddle', name: 'Puddle Jumper 125', price: 0, primary: '#f5c518', secondary: '#1d1d1d', fork: '#f5c518', desc: 'Your trusty starter. Light, forgiving, a little slow.', stats: { speed: 22, accel: 9, handling: 2.3, jump: 7, brake: 16 } },
  { id: 'raincity', name: 'Rain City 250', price: 450, primary: '#d8282a', secondary: '#f4f4f4', fork: '#e8a020', desc: 'Built for wet streets and quick launches.', stats: { speed: 26, accel: 11, handling: 2.45, jump: 7.8, brake: 18 } },
  { id: 'sound', name: 'Sound Shredder 300', price: 1000, primary: '#2a63d8', secondary: '#f4f4f4', fork: '#c9ced8', desc: 'Sharp handling for carving through downtown.', stats: { speed: 29, accel: 12, handling: 2.75, jump: 8.4, brake: 20 } },
  { id: 'cascade', name: 'Cascade Crusher 450', price: 1900, primary: '#3fbf3f', secondary: '#151515', fork: '#e8a020', desc: 'Torque monster. Flies off the dirt park ramps.', stats: { speed: 32, accel: 14, handling: 2.5, jump: 9.6, brake: 21 } },
  { id: 'rainier', name: 'Rainier Rocket 450R', price: 3200, primary: '#ff7a1a', secondary: '#f4f4f4', fork: '#e8a020', desc: 'Race-tuned. Big air, big speed.', stats: { speed: 36, accel: 15.5, handling: 2.7, jump: 10.2, brake: 23 } },
  { id: 'phantom', name: 'Emerald Phantom 500', price: 5000, primary: '#1b1b22', secondary: '#25e07a', fork: '#25e07a', desc: 'The legend of the Emerald City. Top of the line.', stats: { speed: 40, accel: 17, handling: 2.95, jump: 11, brake: 26 } },
];
export const bikeById = (id) => BIKES.find((b) => b.id === id) || BIKES[0];
export const STAT_RANGES = { speed: [18, 42], accel: [7, 18], handling: [2, 3], jump: [6, 11.5], brake: [14, 27] };
export const statPct = (k, v) => Math.round(((v - STAT_RANGES[k][0]) / (STAT_RANGES[k][1] - STAT_RANGES[k][0])) * 100);

export const PAINTS = ['#f5c518', '#d8282a', '#2a63d8', '#3fbf3f', '#ff7a1a', '#1b1b22', '#f4f4f4', '#9b4dff', '#ff4fa3', '#25e07a', '#3ee0ff', '#8a5a2a'];
export const PAINT_COST = 75;
export const ACCESSORIES = [
  { id: 'flames', name: 'Flame Decals', price: 150 },
  { id: 'glow', name: 'Neon Underglow', price: 250 },
  { id: 'goldRims', name: 'Gold Rims', price: 200 },
  { id: 'tallSeat', name: 'Race Number Plates', price: 100 },
];
