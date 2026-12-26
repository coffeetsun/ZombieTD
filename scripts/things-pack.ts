import { packThings } from './things/pack.ts';

/**
 * Cuts the drawn pictures of things from their magenta and packs them for the game. They lie on the branch `art/things`; fetch them with
 *   git fetch origin art/things && mkdir -p out && git archive FETCH_HEAD art/things/raw | tar x -C out
 * then: `node scripts/things-pack.ts [folder of the pictures]`. It writes `src/art/things/drawn/` and `src/art/things/drawn.ts` anew, so
 * all pictures that there are must lie in the folder. What is missing or wrong keeps its plain picture and is named.
 */
const [from = 'out/art/things/raw'] = process.argv.slice(2);
const { drawn, missing, wrong, bytes } = await packThings(from, 'src/art/things/drawn', 'src/art/things/drawn.ts');
console.log(`${Object.keys(drawn).length} drawn`);
for (const [name, size] of Object.entries(bytes)) console.log(`  ${name}  ${Math.round(size / 1024)} KB`);
if (wrong.length > 0) console.log(`wrong:\n  ${wrong.join('\n  ')}`);
if (missing.length > 0) console.log(`missing, ${missing.length}: ${missing.join(' ')}`);
