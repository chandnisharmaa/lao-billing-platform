/**
 * Suggested wording never guesses. Anything the tool cannot know is written as a blank in
 * this exact form, which is easy to see, easy to search for, and blocks approval until filled.
 */
const BLANK = /\[fill in: [^\]]+\]/g;

export function blank(prompt: string): string {
  return `[fill in: ${prompt}]`;
}

export function findBlanks(text: string): string[] {
  return text.match(BLANK) ?? [];
}

export function hasBlanks(text: string): boolean {
  return findBlanks(text).length > 0;
}

export function splitBlanks(text: string): { text: string; blank: boolean }[] {
  const parts: { text: string; blank: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(BLANK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), blank: false });
    parts.push({ text: match[0], blank: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), blank: false });
  return parts;
}
