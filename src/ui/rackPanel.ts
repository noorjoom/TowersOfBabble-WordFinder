/** Rack tiles, "Use this word" with undo, and the "Clear the rack" options. */
import type { Dictionary } from '../data/dictionary';
import type { WordEntry } from '../data/types';
import { clearRack, type ClearOption } from '../search/clearRack';
import { canBuildFrom, countLetters, parseRack, removeWord } from '../search/rack';
import { debounce } from './debounce';
import { byId, el, renderTiles, useWordButton, wordNodes, type UseWord } from './render';

const lettersLeft = (count: number): string =>
  count === 0 ? 'your rack is empty' : `${count} ${count === 1 ? 'letter' : 'letters'} left`;

function optionNode(option: ClearOption, useWord: UseWord): HTMLLIElement {
  const words = el('ul', '', 'clear-words');
  words.append(...option.words.map((entry) => {
    const item = el('li');
    item.append(...wordNodes(entry), useWordButton(entry, useWord));
    return item;
  }));
  const node = el('li', '', 'clear-option');
  const summary = option.leftover === '' ? 'Uses every letter' : `Reroll: ${[...option.leftover].join(' ').toUpperCase()}`;
  node.append(words, el('p', summary, option.leftover === '' ? 'clear-summary full' : 'clear-summary'));
  return node;
}

interface ClearView {
  readonly node: HTMLElement;
  /** Short version for screen readers; reading out every option after each change would be too much. */
  readonly status: string;
}

const noteView = (text: string, className = 'help'): ClearView => ({ node: el('p', text, className), status: text });

function clearView(dict: Dictionary, rackInput: string, useWord: UseWord): ClearView {
  try {
    if (parseRack(rackInput) === '') return noteView('Type your letters above first.');
    const options = clearRack(dict, rackInput);
    const [best] = options;
    if (!best) return noteView('No word can be made from these letters. Reroll them.');
    const list = el('ul', '', 'clear-options');
    list.append(...options.map((o) => optionNode(o, useWord)));
    const result = best.leftover === '' ? 'using every letter' : `with ${lettersLeft(best.leftover.length)}`;
    return { node: list, status: `${options.length} ${options.length === 1 ? 'option' : 'options'} ${result}.` };
  } catch (e) {
    return noteView(e instanceof Error ? e.message : String(e), 'error');
  }
}

/** Wires the rack section. `onRackSet` runs when the rack is changed by a button instead of typing. */
export function createRackPanel(dict: Dictionary, onRackSet: () => void): { readonly useWord: UseWord } {
  const rack = byId<HTMLInputElement>('rack');
  const message = byId('used-word');
  const clearPanel = byId<HTMLDetailsElement>('clear-rack');

  const refreshClearOptions = (): void => {
    if (!clearPanel.open) return;
    const { node, status } = clearView(dict, rack.value, useWord);
    byId('clear-result').replaceChildren(node);
    byId('clear-status').textContent = status;
  };
  const refreshAfterTyping = debounce(refreshClearOptions);

  const setRack = (letters: string): void => {
    rack.value = letters;
    renderTiles(letters, byId('rack-tiles'));
    refreshClearOptions();
    onRackSet();
  };

  const undoButton = (previousRack: string): HTMLButtonElement => {
    const button = el('button', 'Undo', 'pill-button');
    button.type = 'button';
    button.addEventListener('click', () => {
      message.replaceChildren();
      setRack(previousRack);
      byId('rack-heading').focus();
    });
    return button;
  };

  const useWord = (entry: WordEntry): void => {
    // The list can be a moment behind the rack while someone is typing.
    if (!canBuildFrom(entry.letterCounts, countLetters(parseRack(rack.value)))) return;
    const previousRack = rack.value;
    const rest = removeWord(previousRack, entry.word);
    const undo = undoButton(previousRack);
    setRack(rest);
    message.replaceChildren(el('span', `Used ${entry.word.toUpperCase()}, ${lettersLeft(rest.length)}.`), undo);
    // The pressed button is gone; continue at the rack. Focusing the input would open phone keyboards.
    message.scrollIntoView({ block: 'nearest' });
    byId('rack-tiles').scrollIntoView({ block: 'nearest' });
    undo.focus({ preventScroll: true });
  };

  rack.addEventListener('input', () => {
    renderTiles(rack.value, byId('rack-tiles'));
    message.replaceChildren(); // Undo would overwrite what was just typed.
    refreshAfterTyping();
  });
  clearPanel.addEventListener('toggle', refreshClearOptions);
  return { useWord };
}
