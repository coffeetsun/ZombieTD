import { EAST, mostly, thing, type Thing, WEST } from './kit.ts';

/** Light and power. */
export const POWER = {
  torch: thing(200, 0.3, 4, 'electronics', null, 'light needs-power'),
  'head-torch': thing(90, 0.25, 5, 'electronics', null, 'light needs-power'),
  lantern: thing(500, 1.8, 2, 'electronics', null, 'light needs-power'),
  'batteries-small': thing(100, 0.08, 20, 'electronics', 2500, 'power'),
  'batteries-large': thing(280, 0.2, 12, 'electronics', 2500, 'power'),
  'car-battery': thing(15000, 9, 1, 'fuel', 400, 'power engine'),
  'power-bank': thing(250, 0.2, 6, 'electronics', 300, 'power'),
  phone: thing(180, 0.12, 6, 'electronics', null, 'call light needs-power trade'),
  'phone-charger': thing(90, 0.2, 8, 'electronics', null, 'needs-power'),
  radio: thing(600, 1.5, 2, 'electronics', null, 'call needs-power'),
  'walkie-talkie': thing(350, 0.7, 3, 'electronics', null, 'call needs-power'),
  laptop: thing(1700, 2.5, 3, 'electronics', null, 'needs-power trade'),
  tablet: thing(500, 0.7, 4, 'electronics', null, 'needs-power trade'),
  'extension-lead': thing(800, 1.8, 3, 'electronics', null, 'power fasten'),
  'light-bulb': thing(50, 0.3, 10, 'home', null, 'light needs-power'),
  'solar-panel': thing(1800, 3, 2, 'electronics', null, 'power'),
  generator: thing(21000, 60, 1, 'fuel', null, 'power engine'),
} as const satisfies Record<string, Thing>;

export const FUEL = {
  'petrol-can': thing(8000, 11, 1, 'fuel', 180, 'fuel burn engine'),
  'diesel-can': thing(18000, 22, 1, 'fuel', 360, 'fuel burn engine'),
  'gas-bottle': thing(24000, 40, 1, 'fuel', null, 'fuel cooking burn'),
  kerosene: thing(8800, 11, 1, 'fuel', 700, 'fuel burn light'),
  'lighter-fluid': thing(130, 0.18, 10, 'fuel', null, 'burn'),
  'charcoal-bag': thing(3000, 11, 2, 'fuel', null, 'burn cooking'),
  firewood: thing(5000, 12, 2, 'fuel', null, 'burn'),
} as const satisfies Record<string, Thing>;

export const TRADE = {
  'cash-notes': thing(20, 0.03, 50, 'money', null, 'trade'),
  coins: thing(120, 0.04, 30, 'money', null, 'trade'),
  'gold-ring': thing(5, 0.01, 20, 'money', null, 'trade'),
  necklace: thing(12, 0.02, 20, 'money', null, 'trade'),
  earrings: thing(5, 0.01, 20, 'money', null, 'trade'),
  'gold-watch': thing(110, 0.06, 6, 'money', null, 'trade'),
  cigarettes: thing(25, 0.1, 20, 'home', 700, 'trade drug'),
  tobacco: thing(50, 0.15, 12, 'home', 400, 'trade drug', { where: { ...mostly(2, 'europe', 'oceania'), ...mostly(0.3, ...EAST) } }),
  perfume: thing(220, 0.25, 8, 'home', null, 'trade'),
  lipstick: thing(20, 0.03, 20, 'home', null, 'trade'),
  'make-up-kit': thing(120, 0.15, 10, 'home', null, 'trade'),
  camera: thing(350, 0.6, 3, 'electronics', null, 'trade needs-power'),
  'game-console': thing(320, 0.6, 3, 'electronics', null, 'trade play needs-power'),
  headphones: thing(250, 1.5, 4, 'electronics', null, 'trade'),
  'playing-cards': thing(100, 0.12, 8, 'home', null, 'play'),
} as const satisfies Record<string, Thing>;

/** Which door a key is for comes with step 5. */
export const KEYS = {
  'house-key': thing(12, 0.01, 10, 'home', null, 'key'),
  'key-ring': thing(80, 0.05, 6, 'home', null, 'key'),
  'car-key': thing(45, 0.04, 6, 'home', null, 'key engine'),
  'key-card': thing(6, 0.01, 10, 'records', null, 'key'),
  'padlock-key': thing(10, 0.01, 10, 'home', null, 'key'),
} as const satisfies Record<string, Thing>;

/** Things whose only use is what they tell. */
export const STORIES = {
  'family-photo': thing(5, 0.02, 6, 'home', null, 'story'),
  'photo-frame': thing(350, 0.8, 2, 'home', null, 'story'),
  'child-drawing': thing(6, 0.03, 6, 'home', null, 'story'),
  letter: thing(15, 0.03, 6, 'records', null, 'story read'),
  diary: thing(200, 0.3, 3, 'books', null, 'story read'),
  postcard: thing(6, 0.02, 8, 'home', null, 'story'),
  'wedding-ring': thing(60, 0.1, 6, 'money', null, 'story trade'),
  'teddy-bear': thing(250, 3, 2, 'home', null, 'story'),
  'toy-car': thing(60, 0.15, 8, 'home', null, 'story play'),
  doll: thing(200, 1.4, 3, 'home', null, 'story play'),
  'music-box': thing(400, 0.8, 2, 'home', null, 'story'),
  medal: thing(80, 0.15, 6, 'home', null, 'story'),
  passport: thing(40, 0.05, 6, 'records', null, 'story'),
  wallet: thing(110, 0.12, 4, 'money', null, 'story trade'),
  'id-card': thing(6, 0.01, 10, 'records', null, 'story'),
  book: thing(300, 0.4, 8, 'books', null, 'read burn'),
  comic: thing(180, 0.3, 10, 'books', null, 'read burn', { where: mostly(2, 'japan', 'korea', 'taiwan', 'hongkong') }),
  magazine: thing(220, 0.3, 10, 'books', null, 'read burn'),
  newspaper: thing(200, 0.5, 10, 'books', null, 'read burn'),
  'folded-map': thing(90, 0.15, 8, 'books', null, 'read find'),
  notebook: thing(180, 0.3, 8, 'records', null, 'read burn'),
  pen: thing(10, 0.02, 30, 'records', null, ''),
  'school-report': thing(120, 0.2, 8, 'records', null, 'story read'),
} as const satisfies Record<string, Thing>;

export const HOUSEHOLD = {
  plate: thing(900, 1, 5, 'home', null, 'cooking'),
  bowl: thing(700, 1, 5, 'home', null, 'cooking'),
  mug: thing(350, 0.6, 6, 'home', null, 'cooking'),
  glass: thing(250, 0.5, 8, 'home', null, 'cooking'),
  cutlery: thing(150, 0.15, 12, 'home', null, 'cooking'),
  chopsticks: thing(30, 0.05, 20, 'home', null, 'cooking', { where: { ...mostly(3, 'china', 'hongkong', 'taiwan', 'korea', 'japan', 'singapore', 'malaysia'), ...mostly(0.15, ...WEST, 'africa', 'middle-east', 'latin-america', 'south-asia') } }),
  'lunch-box': thing(200, 1.2, 4, 'home', null, 'cooking'),
  thermos: thing(450, 1.2, 3, 'home', null, 'water'),
  pillow: thing(700, 14, 2, 'home', null, 'sleep'),
  blanket: thing(1300, 9, 2, 'home', null, 'sleep warm'),
  'sleeping-bag': thing(1400, 9, 1, 'home', null, 'sleep warm'),
  tent: thing(3200, 14, 1, 'home', null, 'sleep rain'),
  'bin-bags': thing(350, 0.6, 8, 'home', null, 'rain carry'),
  umbrella: thing(350, 0.9, 3, 'home', null, 'rain hit'),
  'flower-pot': thing(900, 3, 3, 'home', null, 'grow'),
  'seed-packets': thing(20, 0.06, 20, 'home', 900, 'grow'),
  'water-container': thing(900, 22, 1, 'home', null, 'water'),
} as const satisfies Record<string, Thing>;
