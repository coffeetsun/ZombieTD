# Second reading of step 7 (vehicles and trains), 29 Dec 2026

Read by somebody who did not write it: `src/sim/vehicle/`, `src/game/motoring.ts`, `src/game/rails.ts`, `src/render/vehicles.ts`, where `play.ts`, `living.ts`, `things.ts`, `insides.ts` and the crowd ask them, and the save of version 16. A finding counts only when a test with the real parts failed for it first. Where no other file is named, the test is in `tests/unit/game/motoringAgain.test.ts`.

Every finding is mended. No rule that saves have seen has changed, no recorded print was made again, no number in `src/content` was turned, and the save stays version 16 with the same fields.

## Findings, the most serious first

### 1. Whoever was in a train between two platforms when the game was kept woke in the street under it
- **What the player sees:** they close the game while their train goes, or after it stopped on the way. Opened again they stand in the street, up to 11.5 m lower, and the train is out of reach. It also happens to a game that is closed by the system, because play is kept every minute.
- **Where:** `openWorld` in `src/game/play.ts`. A train that stands anywhere lies across the squares of the walk map in its own way, and the spot in the cab may be in none that is free. Then they went to the nearest free ground. In 12 journeys at Shibuya and Digbeth, 179 of 548 spots in a train were lost like that.
- **Test:** `whoever was in it when the game was kept is in it when it is opened, wherever it was on its way`. It asks the new `Railway.within`; the old line had no function to call, and the numbers above are of that line.
- **Mended** (f232807): they stand in the same car, at the nearest spot of it with room.

### 2. A bicycle ridden in a house went out through the wall, or stood fast in it
- **What the player sees:** they push a bicycle into their hall and tap it later. They sit on it, and with the first turn of the pedals they are in the street on the other side of the wall. Further in, it does not move at all.
- **Where:** `mount` and `ridesOff` in `src/game/motoring.ts`. `vehicleWays` knows the street and decks with a ramp, and took the street's map for a room.
- **Test:** `one that stands 1 m (2.5 m) behind the door is pushed, and nobody rides it out through a wall`
- **Mended** (865b1f6): in a house one only pushes, and is told so. In a car park with a ramp one rides as before.

### 3. One of the turned that a car was left on stood in it for ever
- **What the player sees:** they run one down, stop over it or beside it and get out. It gets up inside the car, hunts, and never comes out. A save kept it there.
- **Where:** `blocked` in `src/sim/zombie/crowd.ts`: no step was allowed that did not end on free ground, and from the middle of a car none does. While somebody sat in it there was a rule for this, and none afterwards.
- **Test:** `those whom a car was left on come out from under it, and nobody stands in it for ever`
- **Mended** (77ddf4f): whoever stands in something out of doors first goes to where there is more room.

### 4. A tap from a train on a bicycle in the street put them onto it, eleven metres lower
- **What the player sees:** the train goes over a street, they tap a bicycle down there, and sit on it.
- **Where:** `step` in `src/game/motoring.ts` compared only `x` and `z` once the way had ended.
- **Test:** `nobody in a train that goes high over the street gets onto a bicycle that stands below`
- **Mended** (865b1f6): one is at a vehicle only on the same floor, or out of doors within a metre of its height.

### 5. A train left bicycles behind in the air, and swept people off bridges
- **What the player sees:** (a) a bicycle that was pushed into a train and let go hangs where the train stood, or lies in the street. (b) Whoever sits on a bicycle in the cab can start the train, and it leaves without them. (c) One of the turned, or a thing that lies on a footbridge over the rails, is carried off by the train that passes under it.
- **Where:** `step` in `src/game/rails.ts`. Vehicles were not carried, and what was carried was told by `x` and `z` alone.
- **Tests:** `a bicycle that was pushed into it goes along, and is in it still when the game is opened again`, `whoever sits on a bicycle in its cab goes along on it`, `those on a bridge that it goes under stay there, and so does what lies on it`
- **Mended** (fa762a7): vehicles go along, and whatever the train only came over on its way stays (`goesAlong` in `railway.ts`).

### 6. Whoever fell asleep at the wheel hung in the road, and hurried time did not count in a car
- **What the player sees:** (a) they fall asleep from exhaustion at 50 km/h: the car stands still at full pace for hours and drives on when they wake. The same held for a train. (b) While time is hurried the pedals do nothing. (c) An engine that is on burns nothing for as many hours, and nobody hears it.
- **Where:** `frame` in `src/game/play.ts` gave cars and trains no time at all while time was hurried.
- **Tests:** `whoever falls asleep at the wheel rolls on until the car stands, and does not hang in the road at full pace`, `an engine that is on burns what it burns in as many hours, and is heard`, `a pedal ends the hurry, and the car goes`
- **Mended** (36d10c5). A train that somebody sleeps in goes on too. That is the same line of `play.ts`, and no test of its own holds it.

### 7. After a frame that took long the car raced
- **What the player sees:** the picture stops for a second, as when a floor is made, and then the car shoots off at up to six times its pace, with whatever the thumb does just then.
- **Where:** `step` in `src/game/motoring.ts` kept all the time that it had missed, and made up for it twelve steps a frame.
- **Test:** `after a frame that took two seconds a car goes on from where it is, and does not race`
- **Mended** (5b32838): more than a fifth of a second was a stop.

### 8. Two trains drove into each other where their lines come together
- **What the player sees:** at Jurong East and Sapporo, the second train that is driven to the end of its rails ends inside the first.
- **Where:** `ahead` in `src/sim/vehicle/railway.ts` looked only at trains on the same run.
- **Test:** `where the rails of two lines come together a train stops before one that stands there` (`tests/unit/sim/vehicle/railway.test.ts`)
- **Mended** (cc52b3c). From where the trains stand on the first morning, how far each can go is what it was (`node scripts/railways.ts` prints the same table).

### 9. The gate of a car park was shut to whoever came at any pace
- **What the player sees:** they drive at a ramp at 30 km/h and crash into an open gate, because the deck behind it is not made yet. Asked for from 9 m, it was there with 2 to 7 m left at twelve of thirteen ramps, and once not at all. That is the machine here; an iPad is faster.
- **Where:** `src/game/insides.ts`, which asked for a ramp's deck as for a shop's floor, by a walker's distance.
- **Test:** `the deck below a building is there before somebody who drives toward its ramp is`
- **Mended** (eff5af7): whoever drives toward a ramp asks for its deck from 30 m.

### 10. Somebody who got off a bicycle under a block of flats was not in it
- **What the player sees:** they ride under an open block, get off beside the lift, and it cannot be used until they walk out and in again. A bicycle that was pushed in there and left was gone from the street, and somebody under the block could not walk up to one that stood there.
- **Where:** `getOut`, `drags`, `go` and `isSeen` in `src/game/motoring.ts`: the ground under such a block is both the street and its ground floor.
- **Tests:** `whoever gets off a bicycle there is on the ground floor of it, where its lifts are`, `one that was pushed in there and left is seen from the street`
- **Mended** (865b1f6).

### 11. A car left at the foot of a bridge was walked and driven through at its lower end
- **Where:** `stamp` in `src/sim/vehicle/ground.ts`: a car on a deck was not put on the ground where the two are one.
- **Test:** `a car left at the foot of a bridge stands in the way on the ground too, where that and the ramp are one` (`tests/unit/sim/vehicle/fleet.test.ts`)
- **Mended** (ac3af5a).

### 12. Squares of the walk map that trains and cars did not put back
- **What the player sees:** hardly anything: a hand's breadth of floor where a train stood, or a train door that is narrower than it looks. Loading put it right.
- **Where:** two trains side by side have squares in common, and one that was not put down last could not be lifted cleanly (`lifts` in `railway.ts`). A car that left the street under a platform put the platform over it back to the first morning, also where another train stands by now (`lift` in `ground.ts`).
- **Tests:** `a train that went past others leaves the walk map as if all had been put there at once`, `a car that leaves the street under a platform changes nothing up there, where another train stands by now` (`tests/unit/sim/vehicle/railway.test.ts`)
- **Mended** (cc52b3c). Under the low end of a platform, less than a metre high, a car that leaves may still change up to six squares.

### 13. What was put down in a car lay under it
- **What the player sees:** things put down from the seat cannot be picked up after getting out, until the car is moved.
- **Test:** `what is put down out of its seat can be picked up by whoever gets out, and does not lie under it`
- **Mended** (8c83884): it lies beside the door.

### 14. The key on the ground beside a car went along with it
- **What the player sees:** the car was wired and driven off, and the menu still says that a key lies beside its door.
- **Test:** `the key on the ground beside one stays there when it is driven off`
- **Mended** (8c83884): getting in leaves a real key there, which can be picked up.

### 15. In a narrow gap a cyclist was told that the door does not open
- **Test:** `in a gap as narrow as a bicycle one gets off it all the same`
- **Mended** (bcf3b16).

## What was checked and is sound

- **The walk map lent and copied.** 300 cars put at random beside others, near rails and on bridges in five landmarks, then compared with the same save loaded, and with all of them home again. In Levittown, which has no trains, every square is the same both times. In the others only the squares of 11 and 12 differed.
- **Getting in and out.** Every vehicle of eight landmarks was got into and out of. None jumps by more than 0.28 m when somebody gets in, and nobody gets out through a wall. 20 of 1,802 have no side to stand at, and one is told that they cannot be reached.
- **A car on a ramp or in a gate.** At eight ramps a van was stopped at 70 spots each on its way down: there is room to get out at all of them. Kept and loaded at 20 spots each of five of them, it stands where it stood within 5 cm.
- **A save made in a moving car**, and **whoever dies in a car and goes back to the morning**: test `whoever dies in a car far down the road is in it again where it stood that morning, and nothing is left of where it went`.
- **Asleep in a car.** They wake as soon as one hunts them, long before the window gives (some thirty seconds of blows). With a broken window they are awake before the first hand.
- **3,000 moves by chance** with a boot, a glove box and seats, driving in between: test of that name. Nothing lost or made.
- **Migration from 15 to 16**, and everything that a vehicle can become against what the save allows: read, nothing found.
- **A person inside a parked car**, however they came there, gets out of it by a tap and by the stick.
- **Drawing** (`src/render/vehicles.ts`): read, nothing found.

## Where steps 7 and 7b meet

- **A car under a window.** The turned who climb out of a window came down inside a car that was left under it since, because their ways out were worked out before (`sills` in `src/game/climber.ts`). Test `the turned that climb out of it come down beside a car that was left there, and not in it` (`tests/unit/game/climber.test.ts`). **Mended** (024999c). The way of the person was right already.
- **A ladder or a rope in a road** stops a car, as the test from the merge says. A car can stand so near to a ladder's foot that whoever climbs down arrives in its edge. They step out of it with their next step, so it was left.
- **A roof, a ladder, a rope and a vehicle:** nobody gets into one from there, and a bicycle that is pushed is let go before a climb. Sound.

## Suspected, and not shown

- A vehicle below ground, or in a hall, right under rails that lie on the ground would stop a train (`blocks` in `Railway` has no floors). No line of the landmarks that a train can use lies on the ground through a building.
- Which side a train's doors open to is not in the save. One that was driven past a platform on its other side and halted between two has them on the first side again after loading. Nothing leads out there either way.

One test in Chromium, `tests/pictures/drive.spec.ts`, fails on this machine while others work on it, on the commit before this reading as well (`2d084fb`): it gives the save one second to be written, and here that takes longer. It was left as it is.
