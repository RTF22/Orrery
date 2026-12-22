import type { CSSProperties, InputHTMLAttributes } from 'react';

type ReglerProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'min' | 'max' | 'step' | 'value' | 'onChange'> & {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (wert: number) => void;
};

/**
 * Natives `<input type="range">` mit eigener Gestaltung (index.css). WebKit
 * kennt kein Pseudoelement für den gefüllten Teil der Spur; er entsteht dort
 * aus der CSS-Variable `--anteil`.
 */
export function Regler({ min, max, value, onChange, style, ...rest }: ReglerProps): React.JSX.Element {
  const anteil = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <input
      {...rest}
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => { onChange(Number(e.target.value)); }}
      style={{ ...style, '--anteil': `${anteil}%` } as CSSProperties}
    />
  );
}
