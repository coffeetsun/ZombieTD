# Brief for the agent that draws the pictures of things

You are an agent with an image model. Your job is to draw one picture for every thing in the lists below: what the player finds in cupboards, shops and cars, and sees in their bag. The game's code cuts each picture out and makes it small, so every picture must follow the same rules exactly.

Written 26 Dec 2026 by the main session. The owner does not check between pictures and you wait for nobody: you are the only check, so be strict.

## Limits

- Pictures only. Change no code and no file outside `art/things/raw/`. Do not touch `CLAUDE.md`, `docs/` or `vercel.json`.
- Work on a branch named **`art/things`**, made from `main` (if it is already on the remote, check it out and go on from it). Commit only PNG files and one text file `art/things/raw/notes.txt`. **Never push to `main`**, open no pull request, merge nothing, deploy nothing.
- **Push seldom**: once at the end of each list, and once more if you must stop early.
- **Original work only.** No real brand, logo, trademark, maker's mark or product name on anything. **No readable text at all**: labels are plain blocks of colour, stripes and simple shapes (a drawn bean, a fish, a leaf, a cross), never letters or numbers in any script.
- No names of artists, studios, games, shows or real people in any prompt.
- Wherever a person is drawn (a photo, an identity card), they are a clearly adult person seen small and plain, except the child's drawing, which is a drawing of stick figures.

## Going on where a run stopped

- Before making a picture, look whether its file is already in `art/things/raw/`, or is noted as skipped in `notes.txt`. If so, skip it.
- If a run must stop before the end, for any reason: commit, push, and **schedule yourself to run this brief again**, with no need to ask the owner. Go on so until every file is made or noted.
- Each run ends with one line for the owner: how many files there are of the whole number, and which comes next.

## The one prompt

Put the thing's description into the braces. Everything else stays word for word.

```
A single object for an item icon in a survival game: {description}.

Style: clean modern anime illustration, like the props in a visual novel. Crisp dark line art of even weight, cel shading with two tones and a little soft gradient, believable real-world proportions and materials. Muted, slightly desaturated colours that suit a grim modern-day setting. The object looks used and ordinary, not new and not broken. Even, soft light from the front and above, no strong shadows, no rim light, no glow.

View: three-quarter view from slightly above, the whole object in frame, centred, filling about two thirds of the picture, with clear space on every side. Only this one object: no hands, no people, no table, no floor, no shadow on the ground, no other objects.

No text of any kind: no letters, numbers, logos or brand marks. Any label is plain blocks of colour and simple shapes.

Background: one perfectly flat solid magenta colour, #FF00FF, with no gradient, no texture, no shadow and no vignette.

Square image, 1024 by 1024. No watermark, no border.
```

## Keeping one style

1. Draw `tin-beans` first, up to six times, and keep the one that fits the style words best. This is the **anchor**.
2. For every later picture, give the image model the anchor together with the prompt, and add this line at the top of the prompt: `Use exactly the art style, line weight, shading and lighting of the attached image, but draw a different object:`
3. A new conversation with the image model every eight pictures, with the anchor given again.

## Check every picture

Reject and draw again, up to four tries, if: there is any letter, number or logo; there is more than the one object (a pile, a set or a pack that the description asks for is one object); a hand, person or surface is in it; the object is cut off by the edge; the background is not flat magenta, or has a shadow; the style differs from the anchor; the size is not 1024 by 1024; anything in the object itself is pure magenta. A thing that still fails after four tries is skipped and written into `notes.txt` with the reason.

Save each as `art/things/raw/<id>.png`, where `<id>` is the word before the colon in the lists.

## Finish

When every file is made or noted: complete `notes.txt` (what was skipped and why, and what in the model's behaviour made the work hard), commit, push, schedule nothing more, and tell the owner: "All pictures of things are pushed on art/things. Tell the main Claude session."

## The lists

### Food that keeps

- tin-beans: a tin of beans, with a label of plain colour blocks and a simple drawn bean
- tin-fish: a flat oval tin of fish with a ring-pull lid
- tin-meat: a rectangular tin of meat with a key on its side
- tin-soup: a tall tin of soup with a red and white label of plain blocks
- tin-fruit: a tin of fruit with a simple drawn peach on its label
- tin-corn: a small tin of sweetcorn with a yellow label
- tin-tomato: a tin of tomatoes with a simple drawn tomato
- tin-milk: a small tin of condensed milk
- jar-jam: a glass jar of red jam with a checked cloth lid
- jar-pickles: a glass jar of pickled vegetables
- jar-peanut-butter: a jar of peanut butter with a plain lid
- jar-honey: a jar of honey
- rice-bag: a five kilogram bag of rice, plain printed with stripes
- flour-bag: a paper bag of flour
- sugar-bag: a paper bag of sugar
- salt: a round tub of table salt
- pasta: a clear packet of dry pasta
- instant-noodles: a flat packet of instant noodles
- cup-noodles: a cup of instant noodles with a foil lid
- crackers: a box of crackers, plain blocks of colour
- biscuits: a roll packet of biscuits
- cereal-box: a box of breakfast cereal with a simple drawn bowl
- oats: a round tub of oats
- chocolate-bar: a chocolate bar in a plain wrapper, one corner torn open
- sweets-bag: a small bag of wrapped sweets
- crisps: a puffed bag of crisps
- nuts-bag: a bag of mixed nuts
- dried-fruit: a clear bag of dried fruit
- energy-bar: a wrapped energy bar
- cooking-oil: a plastic bottle of cooking oil
- soy-sauce: a dark glass bottle of soy sauce with a red cap
- vinegar: a small bottle of vinegar
- spice-jar: a small glass jar of red spice
- stock-cubes: a small box of stock cubes with two cubes beside it
- tea-box: a box of tea bags
- coffee-jar: a jar of instant coffee
- milk-powder: a tin of milk powder with a plastic lid
- baby-formula: a tin of baby formula with a scoop
- pet-food-tin: a tin of pet food with a simple drawn paw
- pet-food-bag: a large bag of dry pet food

### Fresh food

- bread-loaf: a sliced loaf of bread in a clear bag
- eggs-box: a cardboard box of six eggs, open
- milk-carton: a carton of milk
- butter: a block of butter in foil paper
- cheese: a wedge of yellow cheese in cling film
- yoghurt: a pot of yoghurt with a foil lid
- tofu: a block of tofu in a plastic tray
- apple: a red apple
- banana: a bunch of three bananas
- orange: an orange
- potato: three potatoes
- onion: two brown onions
- carrot: a bunch of carrots
- cabbage: a head of cabbage
- tomato: three tomatoes on the vine
- raw-meat-pack: a tray of raw red meat under cling film
- raw-chicken: a tray of raw chicken pieces under cling film
- raw-fish: a whole raw fish
- sausage-pack: a pack of sausages
- sandwich-pack: a triangular pack with a sandwich
- rice-ball: a rice ball wrapped in seaweed and clear film
- leftovers-box: a plastic food box with leftovers, lid half on
- cooked-rice-box: a takeaway box of cooked rice
- frozen-meal: a frosted box of a frozen ready meal with a simple drawn plate
- frozen-veg: a frosted bag of frozen vegetables
- ice-cream-tub: a tub of ice cream

### Drink

- water-bottle-small: a half-litre plastic bottle of water
- water-bottle-large: a two-litre plastic bottle of water
- water-drum: a large blue water cooler bottle
- soda-can: a drinks can with plain coloured stripes
- soda-bottle: a plastic bottle of dark fizzy drink
- juice-carton: a carton of orange juice with a simple drawn orange
- sports-drink: a bottle of blue sports drink
- energy-drink: a slim drinks can
- canned-coffee: a small can of coffee
- tea-bottle: a bottle of cold green tea
- beer-can: a can of beer, plain gold and white
- beer-bottle: a brown glass bottle of beer
- wine-bottle: a bottle of red wine with a plain label
- spirits-bottle: a square bottle of amber spirits

### Medicine and washing

- bandage-roll: a roll of white bandage
- plaster-box: a small box of sticking plasters with two beside it
- gauze-pack: a sealed pack of gauze pads
- medical-tape: a roll of white medical tape
- disinfectant: a brown bottle of disinfectant
- rubbing-alcohol: a clear bottle of rubbing alcohol with a simple flame mark
- cotton-wool: a bag of cotton wool balls
- painkillers: a blister strip of white pills beside its plain box
- antibiotics: a pill bottle with capsules, plain label
- fever-pills: a small box of pills with a simple thermometer shape
- stomach-pills: a tube of chewable tablets
- allergy-pills: a small blister strip of tiny pills
- sleeping-pills: a small dark pill bottle
- vitamins: a round tub of vitamin tablets
- cough-syrup: a bottle of cough syrup with a measuring cap
- ointment: a tube of ointment
- eye-drops: a tiny bottle of eye drops
- inhaler: an asthma inhaler
- insulin-pen: an insulin pen with its cap beside it
- syringe: a sealed syringe in its packet
- thermometer: a digital thermometer with a blank screen
- tweezers: steel tweezers
- medical-scissors: bandage scissors with a blunt tip
- suture-kit: a small open kit with a curved needle and thread
- splint: a folding padded splint
- first-aid-kit: a green first-aid box with a white cross
- face-mask-box: a box of paper face masks with one pulled out
- gloves-box: a box of thin blue gloves
- blood-pressure-cuff: a blood pressure cuff with its bulb
- crutch: a metal crutch
- soap: a bar of soap
- shampoo: a bottle of shampoo
- toothpaste: a tube of toothpaste
- toothbrush: a toothbrush
- razor: a disposable razor
- toilet-roll: a roll of toilet paper
- sanitary-pads: a soft pack of sanitary pads, plain
- nappies: a pack of nappies, plain
- towel: a folded towel
- bleach: a plastic bottle of bleach with a simple warning shape
- washing-powder: a box of washing powder
- sponge: a kitchen sponge

### Tools

- hammer: a claw hammer
- screwdriver: a flat screwdriver
- screwdriver-set: a small case of screwdrivers, open
- wrench: a steel spanner
- adjustable-spanner: an adjustable spanner
- pliers: a pair of pliers
- wire-cutters: a pair of wire cutters
- bolt-cutters: long-handled bolt cutters
- crowbar: a steel crowbar
- hand-saw: a hand saw
- hacksaw: a hacksaw
- axe: a felling axe
- hatchet: a small hatchet
- sledgehammer: a sledgehammer
- shovel: a shovel
- pickaxe: a pickaxe
- garden-fork: a garden fork
- hoe: a garden hoe
- garden-shears: garden shears
- trowel: a hand trowel
- tape-measure: a tape measure with a blank tape
- drill: a cordless drill
- drill-bits: a small case of drill bits
- nails-box: an open box of nails
- screws-box: an open box of screws
- duct-tape: a roll of grey duct tape
- rope: a coil of rope
- cable-ties: a bundle of cable ties
- wire-coil: a coil of steel wire
- chain: a length of chain
- padlock: a padlock, closed
- toolbox: a metal toolbox, closed
- tool-belt: a leather tool belt with pouches
- ladder: a folding step ladder
- bucket: a plastic bucket
- broom: a broom
- mop: a mop
- glue: a tube of strong glue
- paint-tin: a tin of paint with drips, plain
- paintbrush: a paintbrush
- tarpaulin: a folded blue tarpaulin
- plank: two wooden planks
- plywood-sheet: a sheet of plywood
- metal-sheet: a sheet of corrugated metal
- sandbag: a filled sandbag
- barbed-wire: a coil of barbed wire
- sewing-kit: a small open sewing kit
- scissors: household scissors
- tin-opener: a tin opener
- kitchen-knife: a kitchen knife
- cleaver: a kitchen cleaver
- frying-pan: a frying pan
- cooking-pot: a cooking pot with a lid
- kettle: a stove kettle
- camping-stove: a small camping stove
- gas-canister: a small gas canister for a camping stove, plain
- lighter: a plastic lighter
- matches: a box of matches, half open
- candle: a white candle, part burnt
- fishing-rod: a fishing rod with a reel
- lock-picks: a small case of lock picks, open
- siphon-hose: a coiled clear hose with a hand pump
- water-filter: a hand-pumped water filter
- binoculars: a pair of binoculars
- compass: a compass
- whistle: a metal whistle on a cord
- bicycle-pump: a bicycle hand pump

### Weapons

- baseball-bat: a wooden baseball bat
- nail-bat: a wooden bat with nails driven through its end
- cricket-bat: a cricket bat
- golf-club: a golf club
- hockey-stick: a field hockey stick
- metal-pipe: a length of steel pipe
- table-leg: a broken-off wooden table leg
- machete: a machete
- hunting-knife: a hunting knife with its sheath beside it
- pocket-knife: a folding pocket knife, half open
- homemade-spear: a broom handle with a knife bound to its end with tape
- police-baton: a black baton
- pepper-spray: a small pepper spray can, plain
- stun-gun: a hand-held stun gun
- riot-shield: a clear riot shield, with no words on it
- slingshot: a slingshot
- bow: a simple recurve bow
- arrows: a bundle of arrows
- crossbow: a crossbow
- crossbow-bolts: a bundle of crossbow bolts
- pistol: a plain semi-automatic pistol, no markings
- revolver: a plain revolver, no markings
- shotgun: a plain pump-action shotgun, no markings
- hunting-rifle: a plain bolt-action hunting rifle with a wooden stock, no markings
- pistol-ammo: a small plain box of pistol cartridges, open
- shotgun-shells: a plain box of shotgun shells, open
- rifle-ammo: a plain box of rifle cartridges, open

### Clothes

- t-shirt: a folded plain t-shirt
- shirt: a folded button-up shirt
- jumper: a folded knitted jumper
- hoodie: a folded hooded sweatshirt
- jacket: a casual jacket laid flat
- leather-jacket: a leather jacket laid flat
- raincoat: a yellow raincoat laid flat
- winter-coat: a padded winter coat laid flat
- jeans: folded jeans
- trousers: folded trousers
- shorts: folded shorts
- skirt: a plain skirt laid flat
- dress: a plain dress laid flat
- underwear: a folded pack of plain underwear
- socks: a pair of socks
- trainers: a pair of trainers, no logo
- boots: a pair of leather boots
- work-boots: a pair of heavy work boots
- sandals: a pair of sandals
- cap: a plain cap
- woolly-hat: a knitted hat
- scarf: a folded scarf
- wool-gloves: a pair of knitted gloves
- work-gloves: a pair of heavy work gloves
- belt: a leather belt, coiled
- sunglasses: a pair of sunglasses
- glasses: a pair of glasses
- wristwatch: a plain wristwatch
- bike-helmet: a bicycle helmet
- motorcycle-helmet: a full-face motorcycle helmet
- hard-hat: a yellow hard hat
- hi-vis-vest: an orange high-visibility vest with grey stripes and no words
- police-vest: a dark protective vest with no badge and no words
- firefighter-jacket: a heavy firefighter's jacket with pale stripes and no words
- knee-pads: a pair of knee pads
- gas-mask: a gas mask with a filter
- dust-mask: a dust mask with a valve

### Bags

- plastic-bag: a thin plastic carrier bag, plain
- tote-bag: a cloth tote bag, plain
- handbag: a leather handbag
- bum-bag: a small waist bag
- messenger-bag: a canvas messenger bag
- school-bag: a school backpack
- rucksack: a day rucksack
- hiking-rucksack: a large hiking rucksack with straps
- holdall: a sports holdall
- suitcase: a hard suitcase with wheels and a handle
- cool-box: a plastic cool box with a handle
- shopping-trolley-bag: a two-wheeled pull-along shopping bag

### Light and power

- torch: a hand torch
- head-torch: a head torch with its strap
- lantern: a camping lantern
- batteries-small: a pack of four small batteries, plain
- batteries-large: two large batteries, plain
- car-battery: a car battery
- power-bank: a power bank with a short cable
- phone: a smartphone with a dark blank screen
- phone-charger: a phone charger with its cable
- radio: a small portable radio with an aerial
- walkie-talkie: a pair of walkie-talkies
- laptop: a closed laptop
- tablet: a tablet with a dark blank screen
- extension-lead: a coiled extension lead
- light-bulb: a light bulb
- solar-panel: a small folding solar panel
- generator: a small portable petrol generator, no markings

### Fuel

- petrol-can: a red plastic petrol can
- diesel-can: a green metal jerry can
- gas-bottle: a tall steel gas bottle
- kerosene: a blue plastic can of kerosene
- lighter-fluid: a small tin of lighter fluid, plain
- charcoal-bag: a paper bag of charcoal
- firewood: a tied bundle of firewood

### Things to trade

- cash-notes: a fold of banknotes with plain patterns and no numbers or faces
- coins: a small pile of plain coins
- gold-ring: a gold ring
- necklace: a thin gold necklace
- earrings: a pair of earrings
- gold-watch: a gold wristwatch with a blank face
- cigarettes: a plain pack of cigarettes with two showing
- tobacco: a pouch of rolling tobacco
- perfume: a small glass bottle of perfume
- lipstick: a lipstick, open
- make-up-kit: a small make-up compact, open
- camera: a compact camera, no markings
- game-console: a hand-held game console with a dark blank screen
- headphones: a pair of headphones
- playing-cards: a deck of cards in its plain box, three cards fanned face down

### Keys

- house-key: a single house key
- key-ring: a ring with five keys and a plain fob
- car-key: a car key with a plain remote fob
- key-card: a plain plastic key card with a stripe
- padlock-key: two small padlock keys on a wire ring

### Things with a story

- family-photo: a printed photo of four adults standing together outdoors, seen small and plain, with a white border
- photo-frame: a framed photo of two adults on a beach, seen small and plain
- child-drawing: a child's crayon drawing on paper of stick figures, a house and a sun
- letter: a folded handwritten letter with wavy lines for writing, beside its envelope
- diary: a small diary with a strap
- postcard: a postcard with a simple painted landscape
- wedding-ring: a plain wedding band in a small open box
- teddy-bear: a worn teddy bear
- toy-car: a small toy car
- doll: a rag doll
- music-box: a small wooden music box, open
- medal: a medal on a ribbon in its case
- passport: a passport with a plain cover and a simple emblem of a circle
- wallet: a worn leather wallet
- id-card: a plain identity card with a tiny plain picture of an adult and lines for writing
- book: a paperback book with a plain cover
- comic: a comic book with a cover of plain shapes
- magazine: a magazine with a cover of plain shapes
- newspaper: a folded newspaper with grey lines for writing
- folded-map: a folded paper map, part open, with roads and no words
- notebook: a spiral notebook
- pen: a ballpoint pen
- school-report: a school exercise book with a plain cover

### About the home

- plate: two stacked plates
- bowl: two stacked bowls
- mug: a mug
- glass: a drinking glass
- cutlery: a knife, fork and spoon together
- chopsticks: a pair of chopsticks
- lunch-box: a plastic lunch box
- thermos: a steel vacuum flask
- pillow: a pillow
- blanket: a folded blanket
- sleeping-bag: a rolled sleeping bag
- tent: a tent packed in its bag
- bin-bags: a roll of black bin bags
- umbrella: a folded umbrella
- flower-pot: an empty clay flower pot
- seed-packets: three seed packets with simple drawn vegetables
- water-container: a clear twenty-litre water container with a tap
