import { useId } from 'react';
import type { ComponentProps } from 'react';
import { Regler } from './Regler';

type ReglerZeileProps = Omit<ComponentProps<typeof Regler>, 'id'> & {
  titel: string;
  /** Angezeigter Wert; logarithmische Regler tragen selbst nur 0 bis 1. */
  wert: string;
};

/** Regler über die ganze Breite mit Name und Wert darüber. */
export function ReglerZeile({ titel, wert, ...regler }: ReglerZeileProps): React.JSX.Element {
  const id = useId();
  return (
    <label htmlFor={id} className="flex flex-col px-2 text-[13px]">
      <span className="flex justify-between gap-2">
        <span>{titel}</span>
        <span className="tabular-nums text-leise">{wert}</span>
      </span>
      <Regler {...regler} id={id} aria-label={titel} aria-valuetext={wert} />
    </label>
  );
}
