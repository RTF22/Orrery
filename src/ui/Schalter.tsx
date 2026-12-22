import type { ReactNode } from 'react';

interface SchalterProps {
  an: boolean;
  onAendern(an: boolean): void;
  /** Beschriftung; zugleich der zugängliche Name. */
  children: ReactNode;
  id?: string;
}

/**
 * Ein/Aus-Schalter über die ganze Zeile. Die durchsichtigen Ränder an Bahn
 * und Knopf werden im Hochkontrast des Systems sichtbar.
 */
export function Schalter({ an, onAendern, children, id }: SchalterProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={an}
      onClick={() => { onAendern(!an); }}
      className="flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-white/5 pointer-coarse:min-h-11"
    >
      <span>{children}</span>
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 flex-none rounded-full border transition-colors motion-reduce:transition-none ${an ? 'border-transparent bg-sonne' : 'border-(--spur) bg-linie'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-3.5 w-3.5 rounded-full border border-transparent transition-transform motion-reduce:transition-none ${an ? 'translate-x-4 bg-[#2a1a00]' : 'bg-[#cdd6e8]'}`}
        />
      </span>
    </button>
  );
}
