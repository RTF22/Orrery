/**
 * Die Symbole der Oberfläche: Linienzeichen im 24er-Raster, gefärbt mit der
 * Textfarbe. Sie schmücken nur; den Namen trägt das Bedienelement selbst.
 */
const FORMEN = {
  koerper: (
    <>
      <circle cx="12" cy="12" r="5" />
      <path d="M4.5 16.5C2.6 18.7 2 20.2 2.7 20.9c1.3 1.3 6.7-2 12-7.3s8.6-10.7 7.3-12c-.7-.7-2.2-.1-4.4 1.8" />
    </>
  ),
  kino: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  ereignisse: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 4a9 9 0 0 0 0 16 8.5 8.5 0 0 0 0-16z" fill="currentColor" />
    </>
  ),
  kamera: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
    </>
  ),
  darstellung: (
    <>
      <path d="M4 7h9M19 7h1M4 17h2M12 17h8" />
      <circle cx="16" cy="7" r="2.5" />
      <circle cx="9" cy="17" r="2.5" />
    </>
  ),
  suche: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  schliessen: <path d="M6 6l12 12M18 6 6 18" />,
  teilen: <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  buch: <path d="M12 6.5C10 5 7 4.5 3 5v13.5c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5V20" />,
  abspielen: <path d="M8 5v14l11-7z" fill="currentColor" />,
  anhalten: <path d="M8 5v14M16 5v14" strokeWidth="3" />,
  vorwaerts: <path d="m6 6 6 6-6 6M13 6l6 6-6 6" />,
  rueckwaerts: <path d="m18 6-6 6 6 6M11 6l-6 6 6 6" />,
  auge: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  augeZu: <path d="M3 10.5c2 2.8 5.2 4.5 9 4.5s7-1.7 9-4.5M12 15v3.5M6.5 13.7l-1.7 3M17.5 13.7l1.7 3" />,
  ton: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />,
  tonAus: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />,
  text: <path d="M5 6h14M5 11h14M5 16h9" />,
} as const;

export type SymbolName = keyof typeof FORMEN;

export const SYMBOL_NAMEN = Object.keys(FORMEN) as SymbolName[];

export function Symbol({ name }: { name: SymbolName }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5 flex-none"
    >
      {FORMEN[name]}
    </svg>
  );
}
