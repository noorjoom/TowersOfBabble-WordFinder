const ALPHABET_SIZE = 26;
const CHAR_CODE_A = 97;

/** Counts each letter a..z in a lowercase word. */
export function countLetters(word: string): Uint8Array {
  const counts = new Uint8Array(ALPHABET_SIZE);
  for (let i = 0; i < word.length; i++) {
    const index = word.charCodeAt(i) - CHAR_CODE_A;
    if (index >= 0 && index < ALPHABET_SIZE) counts[index]! += 1;
  }
  return counts;
}

/**
 * Normalises typed rack input: lowercase, spaces and commas ignored.
 * A letter typed twice means it is held twice.
 */
export function parseRack(input: string): string {
  const letters = input.toLowerCase().replace(/[\s,]+/g, '');
  if (!/^[a-z]*$/.test(letters)) throw new Error('Rack can only contain letters a–z.');
  return letters;
}

/** True if every letter the word needs is held at least that many times. */
export function canBuildFrom(wordCounts: Uint8Array, rackCounts: Uint8Array): boolean {
  for (let i = 0; i < ALPHABET_SIZE; i++) {
    if (wordCounts[i]! > rackCounts[i]!) return false;
  }
  return true;
}

/** Takes the word's letters out of the rack, keeping the remaining letters in order. */
export function removeWord(rackInput: string, word: string): string {
  return [...word].reduce((rest, letter) => {
    if (!rest.includes(letter)) throw new Error(`The rack does not have the letters for "${word}".`);
    return rest.replace(letter, '');
  }, parseRack(rackInput));
}
