const INPUT_DEBOUNCE_MS = 150;

/** Delays `fn` until typing pauses. */
export function debounce(fn: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, INPUT_DEBOUNCE_MS);
  };
}
