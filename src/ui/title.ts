import { fill } from '../core/fill.ts';
import { S } from '../content/strings/zh.ts';
import { err } from '../core/result.ts';
import type { SaveProblem } from '../sim/save/migrate.ts';
import type { Save } from '../sim/save/shape.ts';
import type { Hold, Holds, ListedSave, SaveStore } from '../sim/save/store.ts';
import { button, h, randomId } from './dom.ts';
import { notify } from './notice.ts';
import { oneAtATime } from './once.ts';

export interface TitleModel {
  canContinue: boolean;
  /** The id of the save written last. */
  newest: string | null;
  rows: { id: string; line: string }[];
  notice: string | null;
}

function playedTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return fill(S.playedMinutes, { m: minutes });
  return fill(S.playedHours, { h: Math.floor(minutes / 60), m: minutes % 60 });
}

export function titleModel(saves: ListedSave[], usable: boolean): TitleModel {
  const sorted = saves.toSorted((a, b) => b.savedAt - a.savedAt);
  return {
    canContinue: sorted.length > 0,
    newest: sorted[0]?.id ?? null,
    rows: sorted.map((s) => ({
      id: s.id,
      line: fill(S.saveLine, { name: s.name, day: s.day, time: playedTime(s.playedSeconds) }),
    })),
    notice: usable ? null : S.storageOff,
  };
}

/** The next numbered name that no save has. */
export function newSaveName(saves: ListedSave[]): string {
  const taken = new Set(saves.map((s) => s.name));
  for (let n = saves.length + 1; ; n++) {
    const name = fill(S.saveName, { n });
    if (!taken.has(name)) return name;
  }
}

const PROBLEMS: Record<SaveProblem | 'missing' | 'storage-failed', string> = {
  'not-a-save': S.notASave,
  damaged: S.damaged,
  'from-newer-version': S.fromNewerVersion,
  missing: S.missing,
  'storage-failed': S.notSaved,
};

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = h('a', '');
  link.href = url;
  link.download = name;
  link.hidden = true;
  // Safari may take no notice of a link that is not in the page, and reads the file only after the click returns.
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Shows the title, with a line above it when there is something to say. It settles when the screen is up. `start` gets the save that is chosen, which this tab then has to itself. */
export async function showTitle(root: HTMLElement, store: SaveStore, holds: Holds, on: { newGame(): void; start(save: Save, hold: Hold): void }, note: string | null = null): Promise<void> {
  let listOpen = false;
  const failed = (): void => notify(S.actionFailed);
  const once = oneAtATime(failed);
  /** For small actions that do not wait for anything. */
  const safely = (act: () => void) => (): void => {
    try {
      act();
    } catch {
      failed();
    }
  };

  /** Read only once it is held, so that it is the last that anybody wrote. */
  const play = async (id: string, hold: Hold): Promise<boolean> => {
    const save = await store.load(id).catch(() => err('storage-failed' as const));
    if (save.ok) on.start(save.value, hold);
    else {
      hold.release();
      notify(save.error === 'storage-failed' ? S.readFailed : PROBLEMS[save.error]);
    }
    return save.ok;
  };
  const load = (id: string) =>
    once(async () => {
      const hold = await holds.hold(id);
      if (hold) await play(id, hold);
      else askToTake(id);
    });
  const askToTake = (id: string): void => {
    const take = once(async () => {
      if (!(await play(id, await holds.take(id)))) await render();
    });
    root.replaceChildren(h('main', 'title', h('h1', '', S.title), h('p', 'warning', S.openElsewhere), h('nav', '', button(S.takeOver, take, 'primary'), button(S.cancel, once(render)))));
  };

  const importFile = (file: File) =>
    once(async () => {
      // A file that cannot be read at all is treated as one that is not a save.
      const text = await file.text().catch(() => '');
      const save = await store.importText(text, randomId(), Date.now());
      notify(save.ok ? S.imported : PROBLEMS[save.error]);
      if (!save.ok) return;
      listOpen = true;
      await render();
    })();

  const saveRow = ({ id, line }: TitleModel['rows'][number]): HTMLElement => {
    const actions = h('div', 'actions');
    const plain = (): void =>
      actions.replaceChildren(button(S.load, load(id)), button(S.export, showExport), button(S.remove, askRemove));
    const showExport = once(async () => {
      // The text is fetched first: Safari only copies straight from a tap.
      const text = await store.exportText(id);
      if (!text.ok) return notify(text.error === 'storage-failed' ? S.readFailed : PROBLEMS[text.error]);
      const copy = (): void => {
        const done = navigator.clipboard?.writeText(text.value) ?? Promise.reject(new Error('no clipboard'));
        done.then(
          () => notify(S.copied),
          () => notify(S.copyFailed),
        );
      };
      actions.replaceChildren(
        button(S.download, safely(() => download(`moshi-${id.slice(0, 8)}.json`, text.value))),
        button(S.copy, safely(copy)),
        button(S.cancel, plain),
      );
    });
    const askRemove = (): void => {
      const remove = once(async () => {
        await store.remove(id);
        await render();
      });
      actions.replaceChildren(h('span', 'warning', S.removeWarning), button(S.confirmRemove, remove, 'danger'), button(S.cancel, plain));
    };
    plain();
    return h('li', '', h('span', 'line', line), actions);
  };

  const importButton = (): HTMLElement => {
    const input = h('input', '');
    input.type = 'file';
    input.accept = '.json,.txt,application/json,text/plain';
    input.hidden = true;
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) importFile(file);
    });
    return h('div', 'import', button(S.importSave, safely(() => input.click())), input);
  };

  const render = async (): Promise<void> => {
    const listed = await store.list();
    const model = titleModel(listed.ok ? listed.value : [], store.usable || !listed.ok);
    const { newest, rows } = model;
    const list = h('ul', 'saves', ...rows.map(saveRow));
    list.hidden = !listOpen;
    const savesButton = button(S.saves, () => {
      listOpen = !listOpen;
      list.hidden = !listOpen;
      savesButton.setAttribute('aria-expanded', String(listOpen));
    });
    savesButton.setAttribute('aria-expanded', String(listOpen));

    root.replaceChildren(
      h(
        'main',
        'title',
        h('h1', '', S.title),
        note === null ? null : h('p', 'warning', note),
        model.notice === null ? null : h('p', 'warning', model.notice),
        listed.ok ? null : h('p', 'warning', S.readFailed),
        h(
          'nav',
          '',
          listed.ok ? null : button(S.retry, once(render)),
          newest === null ? null : button(S.continue, load(newest), 'primary'),
          button(S.newGame, once(async () => on.newGame()), newest === null ? 'primary' : ''),
          rows.length === 0 ? null : savesButton,
          list,
          importButton(),
        ),
        h('footer', '', h('span', '', fill(S.version, { version: __APP_VERSION__ })), h('span', '', S.credits)),
      ),
    );
  };

  await render();
}
