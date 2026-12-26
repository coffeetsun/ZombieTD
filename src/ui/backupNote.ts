import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { button, h } from './dom.ts';
import { handOver, hasSheet } from './handOver.ts';
import { notify } from './notice.ts';
import { oneAtATime } from './once.ts';

export interface BackupNote {
  element: HTMLElement;
  /** Says that so many hours of play are in no file. The game goes on behind it. */
  show(hours: number): void;
}

/** The reminder to take the save out as a file, which can do it at once. */
export function backupNote(on: { /** The game as it is now. Null when it could not be read. */ file(): Promise<File | null>; /** The player has it. */ given(): void; never(): void }): BackupNote {
  const element = h('div', 'backup');
  element.setAttribute('role', 'status');
  element.hidden = true;
  const once = oneAtATime(() => notify(S.actionFailed));
  const close = (): void => void (element.hidden = true);
  const later = (): HTMLElement => button(S.backupLater, close);
  const ready = (file: File): void => {
    const give = once(async () => {
      if (!(await handOver(file))) return;
      on.given();
      notify(S.exported);
      close();
    });
    element.replaceChildren(h('p', '', S.exportNote), h('div', 'actions', button(hasSheet(file) ? S.shareFile : S.download, give, 'primary'), later()));
  };
  return {
    element,
    show(hours) {
      const take = once(async () => {
        const file = await on.file();
        if (file) ready(file);
        else notify(S.exportFailed);
      });
      const never = (): void => {
        on.never();
        notify(S.backupOff);
        close();
      };
      element.replaceChildren(h('p', '', fill(S.backupDue, { h: hours })), h('div', 'actions', button(S.exportSave, take, 'primary'), later(), button(S.backupNever, never)));
      element.hidden = false;
    },
  };
}
