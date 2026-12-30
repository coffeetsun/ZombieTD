import { expect, test } from 'vitest';
import { parseShot } from '../../../src/game/shotMode.ts';
import { rad } from '../../../src/render/orbit.ts';

const DEFAULTS = { yaw: 0.6, pitch: rad(50), distance: 14.5, quality: 'high', ui: true, place: null, x: 0, z: 0, deck: false, at: false, building: null, floor: 0, doors: 5, hour: 12, weather: 'clear', after: null, open: null, carry: [], lay: [], as: null, choose: null, torch: false, lamp: null, pose: null, hud: null, needs: null, uses: null, hold: null, wounds: [], treated: false, fever: 0, foes: 0, dead: 0, fight: null, treats: null, rounds: null, worn: [], lock: null, does: null, far: null, vehicle: null, climb: null, share: 0, glass: null };

test('the city of an older save', () => {
  expect(parseShot('?shot=1&doors=2')?.doors).toBe(2);
  expect(parseShot('?shot=1&doors=4')?.doors).toBe(4);
  expect(parseShot('?shot=1&doors=9')?.doors).toBe(5);
});

test('not a shot', () => {
  expect(parseShot('?x=1')).toBeNull();
  expect(parseShot('')).toBeNull();
  expect(parseShot('?shot=0')).toBeNull();
});

test('defaults', () => {
  expect(parseShot('?shot=1')).toEqual(DEFAULTS);
  expect(parseShot('?shot=1&yaw=&pitch=&distance=&quality=&ui=')).toEqual(DEFAULTS);
});

test('junk and out-of-range values are clamped, never NaN', () => {
  expect(parseShot('?shot=1&distance=abc&pitch=999&quality=ultra')).toEqual({ ...DEFAULTS, pitch: rad(85) });
  expect(parseShot('?shot=1&distance=Infinity&yaw=Infinity')).toEqual(DEFAULTS);
  expect(parseShot('?shot=1&distance=1')?.distance).toBe(4);
});

test('angles are in degrees and the rest is read as given', () => {
  const shot = parseShot('?shot=1&yaw=-90&pitch=70&distance=120&quality=low&ui=0');
  expect(shot?.yaw).toBeCloseTo(rad(270));
  expect(shot).toMatchObject({ pitch: rad(70), distance: 120, quality: 'low', ui: false });
});

test('a recorded place and where to stand in it', () => {
  expect(parseShot('?shot=1&place=levittown&x=-12.5&z=30')).toMatchObject({ place: 'levittown', x: -12.5, z: 30 });
  expect(parseShot('?shot=1&place=../../secret&x=far')).toMatchObject({ place: null, x: 0 });
});

test('the hour and the weather, with junk left out', () => {
  expect(parseShot('?shot=1&hour=18.5&weather=rain')).toMatchObject({ hour: 18.5, weather: 'rain' });
  expect(parseShot('?shot=1&hour=99&weather=snow')).toMatchObject({ hour: 24, weather: 'clear' });
  expect(parseShot('?shot=1&hour=-3&weather=')).toMatchObject({ hour: 0, weather: 'clear' });
  expect(parseShot('?shot=1&hour=noon')).toMatchObject({ hour: 12 });
});

test('hours since it began ask for the outbreak, and nothing else does', () => {
  expect(parseShot('?shot=1&place=levittown&after=6')?.after).toBe(6);
  expect(parseShot('?shot=1&place=levittown&after=-3')?.after).toBe(0);
  expect(parseShot('?shot=1&place=levittown')?.after).toBeNull();
});

test('what a still shows of things: a piece that stands open, what they carry and what lies about', () => {
  expect(parseShot('?shot=1&open=wall-cupboard&carry=rucksack,tin-beans:12&lay=axe,no%20thing:3,book:2&choose=4')).toEqual({ ...DEFAULTS, open: 'wall-cupboard', carry: [['rucksack', 1], ['tin-beans', 12]], lay: [['axe', 1], ['book', 2]], choose: 4 });
});

test('what a still shows of a fight: what they hold, who is before them, which moment of it, and their wounds', () => {
  expect(parseShot('?shot=1&hold=baseball-bat&foes=2&dead=14&fight=held')).toEqual({ ...DEFAULTS, hold: 'baseball-bat', foes: 2, dead: 14, fight: 'held' });
  expect(parseShot('?shot=1&wounds=bite:arm-left:0.6,cut:head,claw:arm-left:1,cut:tail:1,deep:leg-right:9&treated=1&fever=0.5&treats=bind')).toEqual({ ...DEFAULTS, wounds: [{ kind: 'bite', place: 'arm-left', deep: 0.6 }, { kind: 'cut', place: 'head', deep: 0.5 }, { kind: 'deep', place: 'leg-right', deep: 1 }], treated: true, fever: 0.5, treats: 'bind' });
  expect(parseShot('?shot=1&hold=%3Cb%3E&foes=-3&dead=many&fight=sings&fever=7&treats=cut')).toEqual({ ...DEFAULTS, fever: 1 });
});

test('what a still shows of the days: a lamp, a torch and how they are', () => {
  expect(parseShot('?shot=1&torch=1&lamp=0&pose=lie')).toEqual({ ...DEFAULTS, torch: true, lamp: false, pose: 'lie' });
  expect(parseShot('?shot=1&lamp=1&pose=fly')).toEqual({ ...DEFAULTS, lamp: true });
  expect(parseShot('?shot=1&hud=body&needs=worst&use=water')).toEqual({ ...DEFAULTS, hud: 'body', needs: 'worst', uses: 'water' });
  expect(parseShot('?shot=1&hud=all&needs=many&use=it')).toEqual(DEFAULTS);
});

test('a gun, clothes and locks', () => {
  expect(parseShot('?shot=1&hold=pistol&rounds=3&fight=aims&far=14&worn=work-gloves,hard-hat')).toMatchObject({ hold: 'pistol', rounds: 3, fight: 'aims', far: 14, worn: ['work-gloves', 'hard-hat'] });
  expect(parseShot('?shot=1&lock=home&pick=1')).toMatchObject({ lock: 'home', does: 'pick' });
  expect(parseShot('?shot=1&lock=../x&rounds=-4&far=9000')).toMatchObject({ lock: null, rounds: 0, far: 80 });
});

test('what a still shows of driving: which vehicle, whether they are in it, and how long it goes', () => {
  expect(parseShot('?shot=1&vehicle=van&ride=1&turn=90&engine=1&go=3&wheel=-4&hud=drive-more')).toMatchObject({ vehicle: { kind: 'van', ride: true, turn: rad(90), runs: true, go: 3, wheel: -1 }, hud: 'drive-more' });
  expect(parseShot('?shot=1&vehicle=train&go=900')).toMatchObject({ vehicle: { kind: 'train', ride: false, turn: null, runs: false, go: 30 } });
  expect(parseShot('?shot=1&vehicle=../x')).toMatchObject({ vehicle: null });
});

test('what a still shows of climbing: what they are at, how far along it, and how the panes stand', () => {
  expect(parseShot('?shot=1&climb=rope&share=0.4&glass=broken')).toMatchObject({ climb: 'rope', share: 0.4, glass: 'broken' });
  expect(parseShot('?shot=1&climb=wall&share=-7&glass=melted')).toMatchObject({ climb: null, share: -1, glass: null });
});
