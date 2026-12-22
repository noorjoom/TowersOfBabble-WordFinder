/** Results list that draws rows in batches: all 195k words at once would freeze the page. */
import type { WordEntry } from '../data/types';
import { resultRow, type UseWord } from './render';

export const RESULTS_BATCH_SIZE = 500;
/** Start loading the next batch this far before the button scrolls into view. */
const PRELOAD_MARGIN = '600px';

export interface ResultsView {
  /** Replaces the list with the first batch of `results`. */
  show(results: readonly WordEntry[], useWord?: UseWord): void;
  clear(): void;
}

function countText(total: number, shown: number): string {
  const found = `${total.toLocaleString()} words found`;
  return shown < total ? `${found} (showing ${shown.toLocaleString()})` : found;
}

/** The next batch loads when `moreButton` is pressed or scrolled near the viewport. */
export function createResultsView(body: HTMLElement, count: HTMLElement, moreButton: HTMLButtonElement): ResultsView {
  let results: readonly WordEntry[] = [];
  let shown = 0;
  let useWord: UseWord | undefined;

  const showMore = (): void => {
    const batch = results.slice(shown, shown + RESULTS_BATCH_SIZE);
    body.append(...batch.map((entry) => resultRow(entry, useWord)));
    shown += batch.length;
    count.textContent = countText(results.length, shown);
    moreButton.hidden = shown >= results.length;
  };

  moreButton.addEventListener('click', () => {
    const firstNewRow = shown;
    showMore();
    // The button moves far down (or disappears), so focus continues at the new rows instead.
    const row = body.children[firstNewRow];
    if (row instanceof HTMLElement) {
      row.tabIndex = -1;
      row.focus();
    }
  });
  new IntersectionObserver((changes) => {
    // The button may have been hidden by a newer search since this was queued.
    // While it has focus, loading waits for a press so the focused button stays on screen.
    const canAutoLoad = !moreButton.hidden && document.activeElement !== moreButton;
    if (canAutoLoad && changes.at(-1)?.isIntersecting) showMore();
  }, { rootMargin: PRELOAD_MARGIN }).observe(moreButton);

  return {
    show(newResults, newUseWord) {
      results = newResults;
      useWord = newUseWord;
      shown = 0;
      body.replaceChildren();
      showMore();
    },
    clear() {
      results = [];
      shown = 0;
      body.replaceChildren();
      count.textContent = '';
      moreButton.hidden = true;
    },
  };
}
