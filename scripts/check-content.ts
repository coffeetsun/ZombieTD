import { pathToFileURL } from 'node:url';
import { S } from '../src/content/strings/zh.ts';

/** Words that are missing, and longer words held by two keys (a sign of a copy). */
export function stringProblems(strings: Readonly<Record<string, string>>): string[] {
  const problems: string[] = [];
  const firstKey = new Map<string, string>();
  for (const [key, text] of Object.entries(strings)) {
    if (text.trim() === '') {
      problems.push(`${key}: empty`);
      continue;
    }
    if ([...text].length <= 2) continue;
    const first = firstKey.get(text);
    if (first === undefined) firstKey.set(text, key);
    else problems.push(`${key}: same text as ${first}`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = stringProblems(S);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log(`content: ${Object.keys(S).length} strings, no problems`);
}
