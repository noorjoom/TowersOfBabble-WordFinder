export function counts(s: string) {
  const c = new Int16Array(26);
  for (const x of s) if (x !== "?") c[x.charCodeAt(0) - 97]++;
  return c;
}
export function supply(letters: string, allowance: number) {
  const pool = counts(letters),
    wild = letters.split("?").length - 1;
  return (word: string) => {
    let missing = "";
    const used = new Int16Array(26);
    for (const x of word) {
      const i = x.charCodeAt(0) - 97;
      if (++used[i] > pool[i]) missing += x;
      if (missing.length > wild + allowance) return;
    }
    return { wildcards: missing.slice(0, wild), missing: missing.slice(wild) };
  };
}
