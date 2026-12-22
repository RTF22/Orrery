import type { ReactNode } from 'react';
import { t } from './i18n';

/** Zugeklappter Abschnitt für alles, was man selten braucht. */
export function Feineinstellung({ titel, children }: { titel?: string; children: ReactNode }): React.JSX.Element {
  return (
    <details className="border-t border-linie">
      <summary className="cursor-pointer py-2.5 text-[13px] text-leise hover:text-schrift">
        {titel ?? t('werkzeug.feineinstellung')}
      </summary>
      <div className="flex flex-col gap-2 pb-1">{children}</div>
    </details>
  );
}
