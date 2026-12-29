import { bagFromFront, bigPackFromBehind, Brush, heldBag, LONG, packFromBehind, sideOf, straps, topFromBehind, topFromFront } from './clothes.ts';
import { glove, kneePad } from './gear.ts';
import { head } from './head.ts';
import { between, type Pixels, type Ramp, type Row, type Spot } from './pixels.ts';
import { BAG, GOLD, LEGS, MIDDLE, PACK, type Person, type Pose, SHIRT, SHOE, SKIN, SOLE, type Strikes, TOP, W, WHITE } from './slots.ts';
import { carryWeapon } from './weapon.ts';

/** How far the turned step, as a share of a walk, and how far they drag the other leg behind. */
const [SHUFFLE, DRAGGED] = [0.62, 0.3];
/** Whole pixels that their head hangs lower between the shoulders, and the shoulders themselves. */
export const [HANGS, SLUMPS] = [3, 1];

/** An arm of one of the turned from its shoulder: raised so far, `out` is the way before them across the picture. `toward` is how much of it comes toward the camera. */
function reaching(shoulder: Spot, raised: number, out: number, toward: number, aside: number): [elbow: Spot, hand: Spot] {
  const a = raised * 1.5;
  const elbow: Spot = [shoulder[0] + out * Math.sin(a) * 8.4 + aside, shoulder[1] + Math.cos(a) * 8.4 + Math.sin(a) * toward * 2.4];
  // The hand hangs a little from the wrist.
  const b = Math.max(0.06, a * 1.02 - 0.05);
  return [elbow, [elbow[0] + out * Math.sin(b) * 8.2 - aside * 0.5, elbow[1] + Math.cos(b) * 8 + Math.sin(b) * toward * 2.6]];
}

/** Both arms up beside the head and out, as they draw back to lurch. */
const thrownUp = (shoulder: Spot, side: number): [Spot, Spot] => [[shoulder[0] + side * 5.8, shoulder[1] - 4 + (side < 0 ? 0 : 1.4)], [shoulder[0] + side * 7.4, shoulder[1] - 13 + (side < 0 ? 0 : 2)]];
/** An arm in a fight, seen from in front or from behind: `toward` is 1 when ahead is toward the camera. */
function ahead(from: Spot, [upper, fore]: readonly [number, number], side: number, toward: number): [elbow: Spot, hand: Spot] {
  const elbow: Spot = [from[0] + side * (1.8 + 1.4 * Math.sin(upper)), from[1] + Math.cos(upper) * 8.3 + Math.sin(upper) * 2.6 * toward];
  return [elbow, [elbow[0] - side * (0.6 + 2.6 * Math.sin(fore)), elbow[1] + Math.cos(fore) * 7.6 + Math.sin(fore) * 2.8 * toward]];
}
/** Notes where the hand is that has what they fight with. */
function strikesWith(strikes: Strikes, elbow: Spot, hand: Spot): void {
  const long = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 1;
  strikes.hand = { at: [hand[0], hand[1]], way: [(hand[0] - elbow[0]) / long, (hand[1] - elbow[1]) / long] };
}
/** An arm of one that lies: one up beside the head, the other out from the side. */
const flung = (shoulder: Spot, side: number): [Spot, Spot] => (side < 0 ? [[shoulder[0] - 7, shoulder[1] - 2.5], [shoulder[0] - 9.5, shoulder[1] - 10]] : [[shoulder[0] + 6, shoulder[1] + 5.8], [shoulder[0] + 9.4, shoulder[1] + 12]]);

/** The same arm of somebody so broad that it would go over the edge of their drawing: it is held nearer. */
const kept = ([elbow, hand]: [Spot, Spot], thick: number): [Spot, Spot] => {
  const room = 2 + 3.4 * thick;
  const nearer = ([x, y]: Spot): Spot => [Math.max(room, Math.min(W - 1 - room, x)), y];
  return [nearer(elbow), nearer(hand)];
};

const partWay = (a: Spot, b: Spot, t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function noteLeg({ joints }: Pose, right: boolean, hip: Spot, knee: Spot, foot: Spot): void {
  if (!joints) return;
  joints[right ? 'leg-right' : 'leg-left'] = partWay(hip, knee, 0.8);
  joints[right ? 'foot-right' : 'foot-left'] = [foot[0], foot[1] + 2];
}
function noteArm({ joints }: Pose, right: boolean, shoulder: Spot, elbow: Spot, hand: Spot): void {
  if (!joints) return;
  joints[right ? 'arm-right' : 'arm-left'] = partWay(shoulder, elbow, 0.75);
  joints[right ? 'hand-right' : 'hand-left'] = partWay(elbow, hand, 1.3);
}
/** `ahead` is how far their front has gone across the picture. */
function noteBody({ joints, bob, breath }: Pose, ahead: number): void {
  if (!joints) return;
  joints.head = [MIDDLE + ahead, 10 + bob - breath];
  joints.chest = [MIDDLE + ahead, 30 + bob - breath];
  joints.belly = [MIDDLE + ahead, 39 + bob];
}

/** Toward the camera, or away from it. */
export function fromFront(c: Pixels, p: Person, pose: Pose, away: boolean): void {
  const { build } = p;
  const y = (v: number): number => v + pose.bob;
  const up = -pose.breath;
  const { turned } = pose;
  const swing = pose.moving ? Math.sin(pose.stride) : 0;
  const thick = build.limb;
  if (p.pack && !away) c.slab([[y(25), MIDDLE - build.shoulder - 1.6, MIDDLE + build.shoulder + 1.6], [y(41), MIDDLE - build.shoulder - 1.6, MIDDLE + build.shoulder + 1.6]], PACK);

  if (p.bigPack && !away) {
    c.slab([[y(12), MIDDLE - build.shoulder - 2.6, MIDDLE + build.shoulder + 2.6], [y(17), MIDDLE - build.shoulder - 2.6, MIDDLE + build.shoulder + 2.6]], BAG);
    c.slab([[y(17), MIDDLE - build.shoulder - 1.6, MIDDLE + build.shoulder + 1.6], [y(45), MIDDLE - build.shoulder - 2, MIDDLE + build.shoulder + 2]], PACK);
  }
  const apart = build.hip * 0.52;
  const both = (): void => {
    for (const side of [-1, 1]) {
      // The leg that comes forward is lifted, and so looks a little shorter.
      const kicks = pose.strikes?.kick && side === (away ? 1 : -1) ? pose.strikes.kick[0] : 0;
      const lift = Math.max(0, swing * side * (away ? -1 : 1)) * (pose.running ? 11 : turned ? (side < 0 ? 3.4 : 1.2) : pose.crouched ? 3 : 5) + kicks * (away ? 7 : 5);
      const hip: Spot = [MIDDLE + side * apart, y(46)];
      const knee: Spot = pose.rides ? [MIDDLE + side * (apart + 1.9), 53 - lift] : pose.crouched ? [MIDDLE + side * (apart + 3.4), 56 - lift * 0.5] : [MIDDLE + side * (apart + 0.4), 56 + pose.bob / 2 - lift * 0.35];
      const foot: Spot = pose.rides ? [MIDDLE + side * (apart + 1.6), 63 - lift * 1.3] : [pose.crouched ? MIDDLE + side * (apart + 1.4) : knee[0], 65 - lift];
      legs(c, p, hip, knee, foot, thick);
      noteLeg(pose, side === (away ? 1 : -1), hip, knee, foot);
      const [fx, fy] = foot;
      c.slab(
        p.boots
          ? [[fy - 1, fx - 4 * thick, fx + 4 * thick], [fy + 3, fx - 4.6, fx + 4.6], [fy + 6, fx - 4.5, fx + 4.5]]
          : [[fy + 1, fx - 3.6, fx + 3.6], [fy + 3, fx - 4.2, fx + 4.2], [fy + 6, fx - 4.2, fx + 4.2]],
        SHOE,
      );
      const [sx, sy] = [Math.round(fx), Math.round(fy)];
      laces(c, p, sx, sy, away);
      c.dot(SOLE, ...between([sx - 4, sy + 5], [sx + 3, sy + 5]));
    }
  };
  both();
  noteBody(pose, 0);

  /** Arms that come toward the camera are drawn over the chest. */
  const turnedArms = (): void => {
    for (const side of [-1, 1]) {
      const raised = turned?.arms[side < 0 ? 0 : 1] ?? 0;
      const shoulder: Spot = [MIDDLE + side * (build.shoulder + 0.2), y(28) + up + SLUMPS + (side > 0 ? 0.8 : 0)];
      const [elbow, hand]: [Spot, Spot] = turned?.flung ? kept(flung(shoulder, side), thick) : raised > 1.4 ? kept(thrownUp(shoulder, side), thick) : reaching(shoulder, raised, -side * 0.07, away ? -0.45 : 1, side * (1.6 - raised * 0.7));
      arm(c, p, shoulder, elbow, hand, thick * (away ? 1 : 1 + raised * 0.18), false);
      if (!away && raised > 0.6 && raised < 1.4) {
        // An open hand that comes toward whoever looks: the palm, and the shade between its fingers.
        const [hx, hy] = [Math.round(hand[0]), Math.round(hand[1] + 2)];
        c.oval(hx, hy, 3.6 * thick, 3.9 * thick, SKIN);
        c.dot(SKIN[0], [hx - 1, hy + 2], [hx - 1, hy + 3], [hx + 1, hy + 2], [hx + 1, hy + 3]);
      }
      turned?.hands.push([hand[0], hand[1]]);
    }
  };
  if (turned && away) turnedArms();
  /** Their right hand, which has the bag: to the left in the picture when they come. */
  const [holds, held]: [number, Spot[]] = [away ? 1 : -1, []];
  /** Those that come toward the camera are drawn over the chest. */
  const arms: (() => void)[] = [];
  const weapons: Spot[] = [];
  for (const side of turned ? [] : [-1, 1]) {
    if (pose.strikes) {
      // What goes ahead comes toward whoever looks, or away from them: only a part of it goes up or down in the picture.
      const own = side === holds ? pose.strikes.right : pose.strikes.left;
      const from: Spot = [MIDDLE + side * (build.shoulder + 0.4), y(28) + up];
      const [to, end] = ahead(from, own, side, away ? -1 : 1);
      if (side === holds) strikesWith(pose.strikes, to, end);
      noteArm(pose, side === holds, from, to, end);
      arms.push(() => arm(c, p, from, to, end, thick * (away ? 1 : 1.06), false));
      if (away) arms.pop()?.();
      continue;
    }
    // An arm with something in its hand hangs still.
    const w = swing * side * (away ? -1 : 1) * ((p.held && side === holds) || (p.weapon && side === (p.held ? -holds : holds)) ? 0.25 : 1);
    const shoulder: Spot = [MIDDLE + side * (build.shoulder + 0.4), y(28) + up];
    const elbow: Spot = pose.rides ? [MIDDLE + side * (build.shoulder + 3.6), y(34.5)] : [MIDDLE + side * (build.shoulder + 2.6), y(36.5) + w * 0.8];
    // A runner's hands come up in front of the chest and go back beside the hip.
    const hand: Spot = pose.rides ? [MIDDLE + side * (build.shoulder + 2.4), y(38.5)] : pose.running && !(p.held && side === holds) ? [MIDDLE + side * (build.shoulder + 1 - Math.max(0, -w) * 5), y(39) + w * 5.5] : [MIDDLE + side * (build.shoulder + 2.2 - Math.max(0, -w) * 1.5), y(44) + w * 2.2];
    arm(c, p, shoulder, elbow, hand, thick, false);
    noteArm(pose, side === holds, shoulder, elbow, hand);
    if (p.held && side === holds) held.push(hand);
    if (p.weapon && side === (p.held ? -holds : holds)) weapons.push(hand);
  }

  if (p.bottom === 'skirt') {
    const sway = swing * 1.2;
    c.slab([[y(43), MIDDLE - build.waist, MIDDLE + build.waist], [y(48), MIDDLE - build.hip - 1, MIDDLE + build.hip + 1], [y(58), MIDDLE - build.hip - 3.4 + sway, MIDDLE + build.hip + 3.4 + sway]], LEGS);
    for (const x of [-6, -1, 4]) c.shift(LEGS, -1, ...between([MIDDLE + x, y(51)], [Math.round(MIDDLE + x * 1.3 + sway), y(57)]));
  }

  const s = build.shoulder;
  const long = LONG[p.top];
  const body: Row[] = [
    [y(23) + up, MIDDLE - 5, MIDDLE + 5],
    [y(25) + up, MIDDLE - s * 0.9, MIDDLE + s * 0.9],
    [y(28) + up, MIDDLE - s, MIDDLE + s],
    [y(38), MIDDLE - build.waist, MIDDLE + build.waist],
    [y(48), MIDDLE - build.hip - 0.6, MIDDLE + build.hip + 0.6],
  ];
  if (long > 48) body.push([y(long), MIDDLE - build.hip - 2, MIDDLE + build.hip + 2]);
  else body[4] = [y(long), MIDDLE - build.hip - 0.4, MIDDLE + build.hip + 0.4];
  c.slab(body, TOP);
  const brush = new Brush(c);
  if (away) topFromBehind(brush, p, y, up, long);
  else topFromFront(brush, p, y, up, long);
  if (p.pack) (away ? packFromBehind : straps)(brush, p, y, up);
  if (p.bigPack && !away) straps(brush, p, y, up);
  // Their knees are before them.
  if ((pose.crouched || pose.rides) && !away) both();
  if (p.bag) bagFromFront(c, p, y, up, away);
  head(c, p, y(0) + up + (turned ? HANGS : 0), away ? 'away' : 'toward');
  if (p.bigPack && away) bigPackFromBehind(brush, p, y, up);
  if (turned && !away) turnedArms();
  for (const draw of arms) draw();
  for (const hand of held) heldBag(c, p, hand, 0);
  for (const hand of weapons) carryWeapon(c, p.weapon ?? 'none', hand, hand[0] < MIDDLE ? -0.6 : 0.6);
}

/** A shoe from in front: its laces and the light on its toe. From behind: the seam of its heel. */
function laces(c: Pixels, p: Person, x: number, y: number, away: boolean): void {
  if (away) {
    c.shift(SHOE, -1, ...between([x - 1, y], [x - 1, y + 3]), ...between([x - 3, y + 4], [x + 2, y + 4]));
    if (p.shoes === 'trainers') c.dot(TOP[1], [x - 1, y + 2], [x, y + 2]);
    return;
  }
  c.dot(p.boots ? SOLE : SHOE[0], [x - 1, y + 1], [x, y + 1], [x - 1, y + 3], [x, y + 3]);
  c.shift(SHOE, 1, [x - 3, y + 3], [x - 3, y + 2], [x - 2, y + 4], [x - 1, y + 4]);
  c.shift(SHOE, -1, [x + 2, y + 2], [x + 2, y + 3]);
  if (p.shoes === 'trainers') c.dot(TOP[2], [x - 4, y + 4], [x + 3, y + 4]);
}

/** Both halves of one leg: bare below the knee in shorts and skirts, loose in cargo trousers, close in leggings. */
function legs(c: Pixels, p: Person, hip: Spot, knee: Spot, foot: Spot, thick: number, cloth: Ramp = LEGS, skin: Ramp = SKIN, shoe: Ramp = SHOE): void {
  bareLegs(c, p, hip, knee, foot, thick, cloth, skin, shoe);
  if (p.gear.size > 0) kneePad(c, p.gear, knee, thick, cloth !== LEGS);
}
function bareLegs(c: Pixels, p: Person, hip: Spot, knee: Spot, foot: Spot, thick: number, cloth: Ramp = LEGS, skin: Ramp = SKIN, shoe: Ramp = SHOE): void {
  const loose = p.bottom === 'cargo' ? 0.5 : p.bottom === 'leggings' ? -0.55 : 0;
  const ankle: Spot = [foot[0], foot[1] - 1];
  const bootLeg = (): void => {
    if (p.shoes === 'tallBoots') c.limb([knee[0] * 0.75 + ankle[0] * 0.25, knee[1] * 0.75 + ankle[1] * 0.25], ankle, 3.9 * thick, 3.6 * thick, shoe);
  };
  if (p.bottom === 'shorts' || p.bottom === 'skirt') {
    c.limb(knee, [ankle[0], ankle[1] + 2], 3.1 * thick, 2.6 * thick, skin);
    if (p.bottom === 'shorts') c.limb(hip, knee, 4.8 * thick, 4.7 * thick, cloth);
    else c.limb(hip, knee, 3.8 * thick, 3.3 * thick, skin, false);
    bootLeg();
    return;
  }
  c.limb(hip, knee, 4.6 * thick + loose, 4.1 * thick + loose, cloth);
  c.limb(knee, ankle, 4.1 * thick + loose, (p.look.gender === 'female' && loose <= 0 ? 3.3 : 3.8) * thick + loose, cloth, false);
  const [kx, ky] = [Math.round(knee[0]), Math.round(knee[1])];
  // The seam down its outer side, and cloth that rests on the shoe.
  if (p.bottom !== 'leggings' && cloth === LEGS) {
    const [ax, ay] = [Math.round(ankle[0]), Math.round(ankle[1])];
    c.shift(cloth, -1, ...between([kx + 2, ky - 6], [kx + 2, ky - 3]), ...between([ax - 2, ay - 1], [ax + 1, ay - 2]));
    c.shift(cloth, 1, ...between([kx - 3, ky + 3], [kx - 3, ky + 5]));
  }
  if (p.bottom !== 'leggings') c.shift(cloth, -1, ...between([kx - 3, ky + 1], [kx + 1, ky + 2]), ...between([kx - 1, ky + 5], [kx + 3, ky + 4]));
  if (p.bottom === 'cargo') {
    // A pocket on the thigh.
    c.shift(cloth, -1, ...between([kx - 3, ky - 5], [kx + 2, ky - 5]), ...between([kx - 3, ky - 4], [kx - 3, ky - 1]));
    c.shift(cloth, 1, ...between([kx - 2, ky - 4], [kx + 1, ky - 4]));
  } else if (p.bottom === 'jeans') {
    // Worn pale over the knee and the thigh, and turned up at the foot.
    c.shift(cloth, 1, ...between([kx - 2, ky - 7], [kx - 1, ky - 1]), ...between([kx - 1, ky - 6], [kx, ky - 1]), ...between([kx - 2, ky], [kx + 1, ky]));
    const [ax, ay] = [Math.round(ankle[0]), Math.round(ankle[1])];
    c.dot(cloth[3] as number, ...between([ax - 3, ay - 3], [ax + 2, ay - 3]), ...between([ax - 3, ay - 2], [ax + 2, ay - 2]));
    c.dot(cloth[0] as number, ...between([ax - 3, ay - 4], [ax + 2, ay - 4]));
  } else if (p.bottom === 'leggings') c.shift(cloth, 1, ...between([kx - 2, ky - 8], [kx - 2, ky + 4]));
  else c.shift(cloth, 1, [kx - 2, ky - 1], [kx - 1, ky - 1], [kx, ky - 1]);
  bootLeg();
}

/** An arm with its hand, and what is over it. */
function arm(c: Pixels, p: Person, shoulder: Spot, elbow: Spot, hand: Spot, thick: number, far: boolean): void {
  bareArm(c, p, shoulder, elbow, hand, thick, far);
  if (p.gear.size === 0) return;
  const long = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 1;
  const [ux, uy] = [(elbow[0] - hand[0]) / long, (elbow[1] - hand[1]) / long];
  glove(c, p.gear, [hand[0] - ux * 2.3, hand[1] - uy * 2.3], [ux, uy], thick, far);
}
function bareArm(c: Pixels, p: Person, shoulder: Spot, elbow: Spot, hand: Spot, thick: number, far: boolean): void {
  const cloth: Ramp = far ? [TOP[0], TOP[0], TOP[0], TOP[1]] : TOP;
  const skin: Ramp = far ? [SKIN[0], SKIN[0], SKIN[1], SKIN[1]] : SKIN;
  const long = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 1;
  const past = (by: number): Spot => [hand[0] + ((hand[0] - elbow[0]) / long) * by, hand[1] + ((hand[1] - elbow[1]) / long) * by];
  c.limb(past(1.5), past(2.8), 2.7 * thick, 2.4 * thick, skin);
  if (!far) {
    // A line between thumb and fingers, and the shade in the palm.
    const [px, py] = past(3.6).map(Math.round) as [number, number];
    c.dot(skin[1], [px, py], [px, py + 1], [px + 1, py - 1]);
    c.dot(skin[3], [px - 1, py - 1]);
  }
  if (p.top === 'tee') {
    c.limb(elbow, hand, 2.7 * thick, 2.4 * thick, skin);
    const cuff: Spot = [shoulder[0] + (elbow[0] - shoulder[0]) * 0.75, shoulder[1] + (elbow[1] - shoulder[1]) * 0.75];
    c.limb(shoulder, elbow, 3 * thick, 2.7 * thick, skin);
    c.limb(shoulder, cuff, 3.9 * thick, 3.8 * thick, cloth);
    return;
  }
  if (p.top === 'blouse') {
    // Full at the shoulder, gathered under the elbow, and bare from there.
    c.limb(elbow, hand, 2.6 * thick, 2.3 * thick, skin);
    c.limb(shoulder, elbow, 4.5 * thick, 3.9 * thick, cloth);
    if (!far) c.shift(cloth, -1, ...between([Math.round(elbow[0]) - 3, Math.round(elbow[1]) + 1], [Math.round(elbow[0]) + 2, Math.round(elbow[1]) + 1]));
    return;
  }
  const shirt: Ramp = far ? [SHIRT[0], SHIRT[0], SHIRT[0], SHIRT[1]] : SHIRT;
  if (p.top === 'overall') {
    // The sleeves of the shirt under it, rolled up.
    c.limb(elbow, hand, 2.7 * thick, 2.4 * thick, skin);
    c.limb(shoulder, elbow, 3.9 * thick, 3.6 * thick, shirt);
    if (!far) c.shift(shirt, -1, ...between([Math.round(elbow[0]) - 3, Math.round(elbow[1])], [Math.round(elbow[0]) + 2, Math.round(elbow[1])]));
    return;
  }
  if (p.top === 'vest') {
    c.limb(shoulder, elbow, 3.8 * thick, 3.4 * thick, shirt);
    c.limb(elbow, hand, 3.4 * thick, 3 * thick, shirt, false);
    return;
  }
  const loose = p.top === 'hoodie' || p.top === 'sweater' ? 0.4 : 0;
  c.limb(shoulder, elbow, 4 * thick + loose, 3.6 * thick + loose, cloth);
  c.limb(elbow, hand, 3.6 * thick + loose, 3.2 * thick, cloth, false);
  if (far) return;
  const [ex, ey, hx, hy] = [elbow[0], elbow[1], hand[0], hand[1]].map(Math.round) as [number, number, number, number];
  c.shift(cloth, -1, ...between([ex - 2, ey], [ex + 1, ey + 1]), ...between([hx - 3, hy + 1], [hx + 2, hy + 1]));
  c.shift(cloth, 1, [ex - 2, ey - 2], [ex - 1, ey - 2]);
  if (p.top === 'shirt') c.dot(cloth[3], ...between([hx - 3, hy], [hx + 2, hy]));
  // Ribs at the wrist, a button, or a strap.
  if (p.top === 'hoodie' || p.top === 'sweater') c.dot(cloth[0], [hx - 2, hy + 1], [hx, hy + 1], [hx + 2, hy + 1]);
  if (p.top === 'coat' || p.top === 'jacket') c.dot(cloth[0], ...between([hx - 2, hy], [hx, hy]));
  // The seam where the sleeve is sewn on.
  c.shift(cloth, -1, ...between([Math.round(shoulder[0]) - 3, Math.round(shoulder[1]) + 2], [Math.round(shoulder[0]) + 2, Math.round(shoulder[1]) + 3]));
  if (p.top === 'uniform') {
    const [sx, sy] = [Math.round(shoulder[0]), Math.round(shoulder[1])];
    c.dot(GOLD, ...between([sx - 2, sy + 4], [sx + 1, sy + 4]));
  }
}

/** How far a leg of the turned is swung forward: the nearer one steps, and the further one is dragged after it. */
function shuffle(pose: Pose, stride: number, far: boolean): number {
  if (!pose.moving) return far ? -0.16 : 0.12;
  return far ? Math.min(0, Math.sin(stride) * 0.36) - DRAGGED * 0.35 : Math.sin(stride) * 0.52 * SHUFFLE + 0.06;
}

/** Where a leg is of somebody who rides: round with the pedals, or still before them. The feet are at the lower edge of the drawing, which is put as high as the pedals are. */
function pedals(pose: Pose, stride: number, wide: number): { hip: Spot; knee: Spot; foot: Spot } {
  const hip: Spot = [MIDDLE - 4 * wide, 46 + pose.bob];
  if (pose.rides === 'sits') return { hip, knee: [MIDDLE + 6.5 * wide, 50.5], foot: [MIDDLE + 6 * wide, 63] };
  const [fx, fy] = [MIDDLE + (3 + Math.sin(stride) * 3.6) * wide, 60.6 - Math.cos(stride) * 3.8];
  return { hip, knee: [MIDDLE + (6 + Math.sin(stride) * 1.8) * wide, 51.5 - Math.cos(stride) * 2.4], foot: [fx, fy] };
}

/** Where a leg is of somebody who crouches: the knees before them, one foot behind the other. `wide` is how much of the way ahead goes across the picture. */
function squat(pose: Pose, stride: number, far: boolean, wide: number): { hip: Spot; knee: Spot; foot: Spot } {
  const step = pose.moving ? Math.sin(stride) * 4 : far ? -3 : 2.4;
  const lift = pose.moving ? Math.max(0, Math.cos(stride)) * 2 : 0;
  return { hip: [MIDDLE - 3 * wide, 46 + pose.bob], knee: [MIDDLE + (5.5 + step * 0.7) * wide, 55.5 - lift * 0.6], foot: [MIDDLE + (-1 + step) * wide, 65 - lift] };
}

/** Seen from the side, facing right. */
export function fromSide(c: Pixels, p: Person, pose: Pose): void {
  const { build } = p;
  const y = (v: number): number => v + pose.bob;
  const up = -pose.breath;
  const thick = build.limb;

  const { turned } = pose;
  const leg = (stride: number, far: boolean): void => {
    const kick = far ? undefined : pose.strikes?.kick;
    const swing = kick ? kick[0] : pose.strikes?.wide ? (far ? 0.3 : -0.3) : turned ? shuffle(pose, stride, far) : pose.moving ? Math.sin(stride) * (pose.running ? 0.82 : 0.52) + (pose.running ? 0.12 : 0) : far ? -0.1 : 0.06;
    // The leg that travels forward bends.
    const bend = kick ? kick[1] : turned ? (pose.moving && !far ? Math.max(0, Math.cos(stride)) * 0.6 : 0) + 0.16 : pose.moving ? Math.max(0, Math.cos(stride)) * (pose.running ? 1.55 : 0.95) + (pose.running ? 0.2 : 0.08) : 0.05;
    const low = pose.rides ? pedals(pose, stride, 1) : pose.crouched ? squat(pose, stride, far, 1) : null;
    const hip: Spot = low ? low.hip : [MIDDLE - 0.5, y(46)];
    const knee: Spot = low ? low.knee : [hip[0] + Math.sin(swing) * 10.5, hip[1] + Math.cos(swing) * 10.5];
    const shin = swing - bend;
    const shoe: Ramp = far ? [SHOE[0], SHOE[0], SHOE[0], SHOE[1]] : SHOE;
    const flat = kick || (pose.moving && Math.cos(stride) < 0.3) ? (kick ? 1 : 0) : 1;
    const foot: Spot = low ? low.foot : [knee[0] + Math.sin(shin) * 9.5, flat ? Math.min(65, knee[1] + Math.cos(shin) * 9.5) : 65];
    if (!far) noteLeg(pose, true, hip, knee, foot);
    legs(c, p, hip, knee, foot, thick * 1.05, far ? [LEGS[0], LEGS[0], LEGS[0], LEGS[1]] : LEGS, far ? [SKIN[0], SKIN[0], SKIN[1], SKIN[1]] : SKIN, shoe);
    const [fx, fy] = foot;
    c.slab(
      p.boots
        ? [[fy - 1, fx - 3.6, fx + 3.8], [fy + 2, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 7]]
        : [[fy + 1, fx - 3.4, fx + 3], [fy + 3, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 6.8]],
      shoe,
    );
    const [sx, sy] = [Math.round(fx), Math.round(fy)];
    if (!far) {
      // Laces over the instep, light on the toe, and the heel.
      c.dot(p.boots ? SOLE : SHOE[0], [sx + 2, sy + 1], [sx + 3, sy + 2], [sx + 1, sy]);
      c.shift(SHOE, 1, [sx + 4, sy + 3], [sx + 5, sy + 4], [sx - 2, sy + 2]);
      c.shift(SHOE, -1, ...between([sx - 1, sy + 3], [sx - 1, sy + 4]), ...between([sx - 3, sy + 4], [sx - 1, sy + 4]));
      if (p.shoes === 'trainers') c.dot(TOP[2], ...between([sx, sy + 3], [sx + 2, sy + 4]));
    }
    c.dot(SOLE, ...between([sx - 3, sy + 5], [sx + 6, sy + 5]));
  };
  const reach = (stride: number, far: boolean): Spot => {
    if (turned) {
      const from: Spot = [MIDDLE + 0.5, y(29) + up + SLUMPS];
      const [to, hand] = reaching(from, turned.arms[far ? 1 : 0], 1, 0, 0);
      arm(c, p, from, to, hand, thick * 1.05, far);
      if (!far) turned.hands.push([hand[0], hand[1]]);
      return hand;
    }
    if (pose.strikes) {
      const [upper, fore] = far ? pose.strikes.left : pose.strikes.right;
      const from: Spot = [MIDDLE - 0.5 + (far ? 1 : 0), y(29) + up];
      const to: Spot = [from[0] + Math.sin(upper) * 8.5, from[1] + Math.cos(upper) * 8.5];
      const end: Spot = [to[0] + Math.sin(fore) * 7.8, to[1] + Math.cos(fore) * 7.8];
      if (!far) strikesWith(pose.strikes, to, end);
      if (!far) noteArm(pose, true, from, to, end);
      arm(c, p, from, to, end, thick * 1.05, far);
      return end;
    }
    // An arm with something in its hand hangs still.
    const still = (p.held !== null || p.weapon !== null) && !far;
    const swing = pose.rides ? (pose.rides === 'sits' ? 0.72 : 0.86) : pose.crouched ? 0.35 + (pose.moving && !still ? Math.sin(stride) * 0.2 : 0) : still ? (pose.moving ? Math.sin(stride) * 0.1 : 0) - (p.held === 'suitcase' ? 0.3 : 0) : pose.moving ? Math.sin(stride) * (pose.running ? 0.95 : 0.6) - (pose.running ? 0.15 : 0) : 0.08;
    const shoulder: Spot = [MIDDLE - 0.5, y(29) + up];
    const elbow: Spot = [shoulder[0] + Math.sin(swing) * 8.5, shoulder[1] + Math.cos(swing) * 8.5];
    const bent = swing + (pose.rides ? 0.42 : pose.crouched ? 1 : still ? 0.1 : pose.running ? 1.5 : pose.moving ? 0.45 : 0.2);
    const hand: Spot = [elbow[0] + Math.sin(bent) * 7.5, elbow[1] + Math.cos(bent) * 7.5];
    if (!far) noteArm(pose, true, shoulder, elbow, hand);
    arm(c, p, shoulder, elbow, hand, thick * 1.05, far);
    return hand;
  };

  noteBody(pose, 2);
  reach(pose.stride, true);
  leg(pose.stride + Math.PI, true);
  leg(pose.stride, false);
  if (p.bottom === 'skirt') {
    const sway = pose.moving ? Math.abs(Math.sin(pose.stride)) * (pose.running ? 4 : 2.4) : 0;
    c.slab([[y(43), MIDDLE - build.waist * 0.72, MIDDLE + build.waist * 0.72], [y(48), MIDDLE - build.hip * 0.86, MIDDLE + build.hip * 0.82], [y(58), MIDDLE - build.hip * 1.05 - sway, MIDDLE + build.hip + sway]], LEGS);
    c.shift(LEGS, -1, ...between([22, y(50)], [21, y(57)]), ...between([27, y(50)], [28, y(57)]));
  }
  if (p.pack) {
    c.slab([[y(24) + up, 11.5, 18], [y(26) + up, 9, 19], [y(40), 8.5, 19], [y(43), 11, 18]], PACK);
    c.slab([[y(33), 6.8, 13], [y(41), 6.8, 13]], PACK, -0.2);
    c.shift(PACK, -1, ...between([9, y(31)], [17, y(31)]));
  }
  if (p.bigPack) {
    c.slab([[y(17) + up, 7, 18], [y(20) + up, 5, 19], [y(43), 4.6, 19], [y(47), 7, 18]], PACK);
    c.slab([[y(13) + up, 5, 17], [y(18) + up, 5, 17]], BAG);
    c.slab([[y(31), 2.6, 10], [y(43), 2.6, 10]], PACK, -0.2);
    c.dot(PACK[0], ...between([12, y(19) + up], [12, y(44)]));
  }
  // The chest is deeper than the waist, and a woman's more so.
  const deep = build.shoulder * 0.66;
  const chest = p.look.gender === 'female' ? 1.4 : 0.6;
  const long = LONG[p.top];
  const body: Row[] = [
    [y(23) + up, MIDDLE - 4, MIDDLE + 3],
    [y(26) + up, MIDDLE - deep, MIDDLE + deep - 0.6],
    [y(32), MIDDLE - deep - 0.2, MIDDLE + deep + chest],
    [y(39), MIDDLE - build.waist * 0.72, MIDDLE + build.waist * 0.74],
    [y(Math.min(long, 48)), MIDDLE - build.hip * 0.78, MIDDLE + build.hip * 0.74],
  ];
  if (long > 48) body.push([y(long), MIDDLE - build.hip * 0.9, MIDDLE + build.hip * 0.86]);
  c.slab(body, TOP);
  const front = Math.round(MIDDLE + build.waist * 0.74) - 1;
  if (p.top === 'jacket' || p.top === 'coat') {
    c.dot(WHITE, ...between([front, y(28)], [front, y(31)]), [front - 1, y(27) + up]);
    c.dot(TOP[0], ...between([front - 1, y(28)], [front - 1, y(long - 2)]));
  } else if (p.top === 'hoodie') {
    c.slab([[y(21) + up, 15, 21], [y(27) + up, 15.5, 23]], TOP);
    c.dot(TOP[0], ...between([front - 5, y(39)], [front - 1, y(39)]), ...between([front - 6, y(40)], [front - 7, y(44)]));
  } else if (p.top === 'tee') c.dot(SHIRT[2], ...between([front - 9, y(32)], [front, y(32)]), ...between([front - 9, y(33)], [front, y(33)]));
  else sideOf(c, p, y, up, long, front);
  c.shift(TOP, -1, ...between([18, y(long - 2)], [30, y(long - 2)]));
  if (p.pack || p.bigPack) {
    for (let v = 25; v < 37; v++) {
      const x = Math.round(19 + Math.sin(((v - 25) / 12) * Math.PI) * 5);
      c.dot(PACK[1], [x, y(v) + (v < 28 ? up : 0)], [x + 1, y(v) + (v < 28 ? up : 0)]);
    }
  }
  if (pose.crouched) leg(pose.stride, false);
  head(c, p, y(0) + up + (turned ? HANGS : 0), 'side');
  if (p.bag) {
    for (const k of [0, 1]) c.dot(k ? BAG[2] : BAG[0], ...between([20 + k, y(25) + up], [25 + k, y(43)]));
    c.slab([[y(42), 17.5, 29], [y(52), 17, 29.5]], BAG);
    c.dot(BAG[0], ...between([18, y(46)], [28, y(46)]));
    c.dot(GOLD, [23, y(47)]);
  }
  const hand = reach(pose.stride + Math.PI, false);
  if (p.held) heldBag(c, p, hand, -1);
  else if (p.weapon) carryWeapon(c, p.weapon, hand, 1);
}

/** How much of a stride is across the picture when they go half toward the camera or half away from it. */
const SLANT = 0.74;

/** Half toward the camera, or half away from it, and to the right. Their right side is the nearer one. */
export function fromCorner(c: Pixels, p: Person, pose: Pose, away: boolean): void {
  const { build } = p;
  const y = (v: number): number => v + pose.bob;
  const up = -pose.breath;
  const thick = build.limb;
  /** On which side of the picture their nearer side is, and which way along it going on leads down it. */
  const [near, down] = away ? [1, -1] : [-1, 1];
  const dim = (r: Ramp): Ramp => [r[0], r[0], r[1], r[2]];

  const { turned } = pose;
  const swingOf = (stride: number): number => (pose.strikes?.kick && stride === pose.stride ? pose.strikes.kick[0] : pose.strikes?.wide ? (stride === pose.stride ? -0.28 : 0.28) : turned ? shuffle(pose, stride, Math.abs(stride - pose.stride) > 1) : pose.moving ? Math.sin(stride) * (pose.running ? 0.82 : 0.52) + (pose.running ? 0.12 : 0) : 0);
  /** What is further away stands a little higher in the picture. */
  const depthOf = (stride: number, far: boolean): number => (far ? -0.9 : 0) + (pose.moving ? Math.sin(swingOf(stride)) * 1.6 * down : 0);
  const planted = (stride: number): boolean => !pose.moving || Math.cos(stride) < 0.3 || (turned !== undefined && Math.abs(stride - pose.stride) > 1);
  /** The lower of the feet that stand is on the ground. */
  const lowest = Math.max(...[false, true].map((far) => (planted(pose.stride + (far ? Math.PI : 0)) ? depthOf(pose.stride + (far ? Math.PI : 0), far) : -Infinity)));

  const leg = (stride: number, far: boolean): void => {
    const side = far ? -near : near;
    const swing = swingOf(stride);
    const kick = far ? undefined : pose.strikes?.kick;
    const bend = kick ? kick[1] : turned ? (pose.moving && !far ? Math.max(0, Math.cos(stride)) * 0.6 : 0) + 0.12 : pose.moving ? Math.max(0, Math.cos(stride)) * (pose.running ? 1.5 : 0.9) + (pose.running ? 0.2 : 0.06) : 0.02;
    const squats = pose.rides ? pedals(pose, stride, SLANT) : pose.crouched ? squat(pose, stride, far, SLANT) : null;
    const hip: Spot = [MIDDLE + side * build.hip * 0.42 - (squats ? 1.5 : 0), y(46)];
    const knee: Spot = squats ? [squats.knee[0] + side * 2.4, squats.knee[1] + (far ? -0.6 : 0.6)] : [hip[0] + Math.sin(swing) * 10.5 * SLANT, hip[1] + Math.cos(swing) * 10.3];
    const shin = swing - bend;
    const low = Math.min(65, 65 + depthOf(stride, far) - lowest);
    const foot: Spot = squats ? [squats.foot[0] + side * 2.2, Math.min(65, squats.foot[1] + (far ? -1 : 0))] : [knee[0] + Math.sin(shin) * 9.5 * SLANT, planted(stride) && !kick ? low : Math.min(low, knee[1] + Math.cos(shin) * 9.5)];
    const shoe = far ? dim(SHOE) : SHOE;
    noteLeg(pose, !far, hip, knee, foot);
    legs(c, p, hip, knee, foot, thick * 1.02, far ? dim(LEGS) : LEGS, far ? dim(SKIN) : SKIN, shoe);
    const [fx, fy] = foot;
    const [heel, toe] = away ? [4.2, 4.6] : [3.8, 5.4];
    c.slab(
      p.boots
        ? [[fy - 1, fx - 3.9 * thick, fx + 3.9 * thick], [fy + 3, fx - heel, fx + toe], [fy + 6, fx - heel, fx + toe + 0.4]]
        : [[fy + 1, fx - 3.5, fx + 3.3], [fy + 3, fx - heel, fx + toe - 0.4], [fy + 6, fx - heel, fx + toe]],
      shoe,
    );
    const [sx, sy] = [Math.round(fx), Math.round(fy)];
    if (!far && away) c.shift(SHOE, -1, ...between([sx - 2, sy], [sx - 2, sy + 3]), ...between([sx - 4, sy + 4], [sx + 2, sy + 4]));
    if (!far && !away) {
      c.dot(p.boots ? SOLE : SHOE[0], [sx + 1, sy + 1], [sx + 2, sy + 1], [sx + 1, sy + 3], [sx + 2, sy + 3]);
      c.shift(SHOE, 1, [sx + 3, sy + 4], [sx + 2, sy + 4], [sx - 2, sy + 2]);
    }
    if (p.shoes === 'trainers' && !far) c.dot(TOP[2], ...between([sx - 2, sy + 3], [sx - 1, sy + 4]));
    c.dot(SOLE, ...between([sx - 4, sy + 5], [sx + 4, sy + 5]));
  };
  const reach = (stride: number, far: boolean): Spot => {
    const side = far ? -near : near;
    if (turned) {
      const from: Spot = [MIDDLE + side * build.shoulder * 0.8, y(28.5) + up + SLUMPS + (far ? -0.5 : 0.6)];
      const raised = turned.arms[far ? 1 : 0];
      const [to, hand] = raised > 1.4 && !far ? thrownUp(from, side) : reaching(from, raised, SLANT, down * 0.55, side * 0.6);
      arm(c, p, from, to, hand, thick * 1.02, far);
      if (!far) turned.hands.push([hand[0], hand[1]]);
      return hand;
    }
    if (pose.strikes) {
      const [upper, fore] = far ? pose.strikes.left : pose.strikes.right;
      const from: Spot = [MIDDLE + side * build.shoulder * (far ? 0.84 : 0.8), y(28.5) + up + (far ? -0.5 : 0.4)];
      const to: Spot = [from[0] + side * 0.9 + Math.sin(upper) * 8.5 * SLANT, from[1] + Math.cos(upper) * 8.4 + Math.sin(upper) * down * 1.6];
      const end: Spot = [to[0] + Math.sin(fore) * 7.8 * SLANT, to[1] + Math.cos(fore) * 7.8 + Math.sin(fore) * down * 1.8];
      if (!far) strikesWith(pose.strikes, to, end);
      noteArm(pose, !far, from, to, end);
      arm(c, p, from, to, end, thick * 1.02, far);
      return end;
    }
    const still = (p.held !== null || p.weapon !== null) && !far;
    const swing = pose.rides ? (pose.rides === 'sits' ? 0.72 : 0.86) : pose.crouched ? 0.3 + (pose.moving && !still ? Math.sin(stride) * 0.2 : 0) : still ? (pose.moving ? Math.sin(stride) * 0.1 : 0) - (p.held === 'suitcase' ? 0.25 : 0) : pose.moving ? Math.sin(stride) * (pose.running ? 0.9 : 0.58) - (pose.running ? 0.12 : 0) : 0.04;
    const shoulder: Spot = [MIDDLE + side * build.shoulder * (far ? 0.84 : 0.8), y(28.5) + up + (far ? -0.5 : 0.4)];
    const elbow: Spot = [shoulder[0] + side * 0.9 + Math.sin(swing) * 8.5 * SLANT, shoulder[1] + Math.cos(swing) * 8.4 + Math.max(0, Math.sin(swing)) * down * 0.8];
    const bent = swing + (pose.rides ? 0.42 : pose.crouched ? 0.9 : still ? 0.08 : pose.running ? 1.45 : pose.moving ? 0.42 : 0.12);
    const hand: Spot = [elbow[0] + Math.sin(bent) * 7.5 * SLANT, elbow[1] + Math.cos(bent) * 7.5 + Math.max(0, Math.sin(bent)) * down * (pose.running ? 1.6 : 0.6)];
    noteArm(pose, !far, shoulder, elbow, hand);
    arm(c, p, shoulder, elbow, hand, thick * 1.02, far);
    return hand;
  };

  // What is on their back lies behind them, or before.
  if (p.pack && !away) c.slab([[y(24) + up, 11.5, 22], [y(26) + up, MIDDLE - build.shoulder - 2.6, 23], [y(40), MIDDLE - build.shoulder - 3, 23], [y(43), MIDDLE - build.shoulder - 1, 22]], PACK);
  if (p.bigPack && !away) {
    c.slab([[y(13) + up, 6, 24], [y(18) + up, 6, 24]], BAG);
    c.slab([[y(17) + up, 8, 22], [y(20) + up, MIDDLE - build.shoulder - 5.4, 23], [y(43), MIDDLE - build.shoulder - 6, 23], [y(46), MIDDLE - build.shoulder - 3, 22]], PACK);
  }
  noteBody(pose, away ? -2 : 2);
  reach(pose.stride, true);
  leg(pose.stride + Math.PI, true);
  leg(pose.stride, false);
  const wide = 0.92;
  if (p.bottom === 'skirt') {
    const sway = pose.moving ? Math.sin(pose.stride) * (pose.running ? 2.6 : 1.6) : 0;
    c.slab([[y(43), MIDDLE - build.waist * wide, MIDDLE + build.waist * wide], [y(48), MIDDLE - build.hip - 0.4, MIDDLE + build.hip + 0.2], [y(58), MIDDLE - build.hip - 2.6 - Math.abs(sway), MIDDLE + build.hip + 2.4 + Math.abs(sway)]], LEGS);
    for (const x of [-5, 1, 5]) c.shift(LEGS, -1, ...between([MIDDLE + x, y(51)], [Math.round(MIDDLE + x * 1.3 + sway), y(57)]));
  }
  const s = build.shoulder * wide;
  const long = LONG[p.top];
  const body: Row[] = [
    [y(23) + up, MIDDLE - 4.6, MIDDLE + 4.6],
    [y(25) + up, MIDDLE - s * 0.88, MIDDLE + s * 0.88],
    [y(28) + up, MIDDLE - s, MIDDLE + s],
    [y(33), MIDDLE - s * 0.94, MIDDLE + s * 0.92 + (p.look.gender === 'female' && !away ? 0.9 : 0)],
    [y(38), MIDDLE - build.waist * 0.94, MIDDLE + build.waist * 0.94],
    [y(Math.min(long, 48)), MIDDLE - build.hip * 0.94 - 0.4, MIDDLE + build.hip * 0.94 + 0.4],
  ];
  if (long > 48) body.push([y(long), MIDDLE - build.hip - 1.6, MIDDLE + build.hip + 1.4]);
  c.slab(body, TOP);
  // The middle of the chest has gone to the right, that of the back to the left, and what lies beyond it is narrower.
  const shift = 3 * down;
  const across = (x: number): number => {
    const u = (x - MIDDLE) / build.shoulder;
    return MIDDLE + shift + Math.sign(u) * Math.min(Math.abs(u), 1.4) * (s - Math.sign(u) * shift);
  };
  const brush = new Brush(c, across);
  if (away) topFromBehind(brush, p, y, up, long);
  else topFromFront(brush, p, y, up, long);
  // The seam down their side.
  const seam = Math.round(MIDDLE + near * build.waist * 0.72);
  if (p.top !== 'overall') c.shift(TOP, -1, ...between([seam, y(33)], [seam, y(Math.min(long, 48) - 2)]));
  if (p.pack) {
    if (away) c.slab([[y(24) + up, MIDDLE + 2, MIDDLE + s * 0.72], [y(26) + up, MIDDLE + 2, MIDDLE + s * 0.8], [y(41), MIDDLE + 2, MIDDLE + s * 0.84], [y(43), MIDDLE + 2, MIDDLE + s * 0.7]], dim(PACK), 0, true);
    (away ? packFromBehind : straps)(away ? new Brush(c, (x) => MIDDLE - 2.4 + (x - MIDDLE) * 0.88) : brush, p, y, up);
  }
  if (p.bigPack && !away) straps(brush, p, y, up);
  if (pose.crouched && !away) {
    leg(pose.stride + Math.PI, true);
    leg(pose.stride, false);
  }
  head(c, p, y(0) + up + (turned ? HANGS : 0), away ? 'far' : 'near');
  if (p.bigPack && away) bigPackFromBehind(new Brush(c, (x) => MIDDLE - 2.6 + (x - MIDDLE) * 0.9), p, y, up);
  if (p.bag) {
    // It hangs at their right hip, which is the nearer one.
    const x = MIDDLE + near * (build.hip * 0.62);
    for (const k of [0, 1]) c.dot(k ? BAG[2] : BAG[0], ...between([Math.round(across(MIDDLE - near * build.shoulder * 0.55)), y(25) + up + k], [Math.round(x), y(43) + k]));
    c.slab([[y(43), x - 5, x + 5], [y(53), x - 5.3, x + 5.3]], BAG);
    c.dot(BAG[0], ...between([Math.round(x) - 4, y(47)], [Math.round(x) + 4, y(47)]));
    c.dot(GOLD, [Math.round(x), y(48)]);
  }
  const hand = reach(pose.stride + Math.PI, false);
  if (p.held) heldBag(c, p, hand, -1);
  else if (p.weapon) carryWeapon(c, p.weapon, hand, SLANT);
}
