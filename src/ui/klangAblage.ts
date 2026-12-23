/**
 * Eigene Klänge des Nutzers: Dateien vom Gerät, abgelegt in der IndexedDB
 * dieses Browsers. Sie werden nie übertragen. Bewusst nicht im App-Store:
 * Dateien gehören weder in Sitzung noch Link.
 */
export interface EigenerKlang {
  readonly id: number;
  readonly name: string;
  readonly blob: Blob;
}

const DATENBANK = 'orrery.klaenge';
const LAGER = 'dateien';

function oeffnen(): Promise<IDBDatabase> {
  return new Promise((fertig, fehler) => {
    const anfrage = indexedDB.open(DATENBANK, 1);
    anfrage.onupgradeneeded = () => { anfrage.result.createObjectStore(LAGER, { keyPath: 'id', autoIncrement: true }); };
    anfrage.onsuccess = () => { fertig(anfrage.result); };
    anfrage.onerror = () => { fehler(anfrage.error ?? new Error('IndexedDB')); };
    anfrage.onblocked = () => { fehler(new Error('IndexedDB gesperrt')); };
  });
}

/** Eine Anfrage in einer eigenen Transaktion; fertig erst, wenn sie festgeschrieben ist. */
async function ausfuehren<T>(modus: IDBTransactionMode, tun: (lager: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await oeffnen();
  try {
    return await new Promise<T>((fertig, fehler) => {
      const vorgang = db.transaction(LAGER, modus);
      const anfrage = tun(vorgang.objectStore(LAGER));
      vorgang.oncomplete = () => { fertig(anfrage.result); };
      vorgang.onabort = () => { fehler(vorgang.error ?? new Error('IndexedDB')); };
    });
  } finally {
    db.close();
  }
}

/** Alle abgelegten Klänge; ohne IndexedDB (gesperrt, privates Fenster) keine. */
export async function klaengeLesen(): Promise<EigenerKlang[]> {
  try {
    return await ausfuehren<EigenerKlang[]>('readonly', (l) => l.getAll() as IDBRequest<EigenerKlang[]>);
  } catch {
    return [];
  }
}

export async function klangAblegen(datei: File): Promise<EigenerKlang> {
  const eintrag = { name: datei.name, blob: new Blob([datei], { type: datei.type }) };
  const id = Number(await ausfuehren('readwrite', (l) => l.add(eintrag)));
  return { id, ...eintrag };
}

export async function klangEntfernen(id: number): Promise<void> {
  await ausfuehren('readwrite', (l) => l.delete(id));
}

/** Kann dieser Browser die Datei abspielen? Gefragt wird das Audio-Element selbst, nicht die Endung. */
export function istAbspielbar(datei: Blob): Promise<boolean> {
  return new Promise((fertig) => {
    const el = new Audio();
    const adresse = URL.createObjectURL(datei);
    const ende = (gut: boolean) => (): void => {
      clearTimeout(uhr);
      el.onloadedmetadata = null;
      el.onerror = null;
      el.removeAttribute('src');
      URL.revokeObjectURL(adresse);
      fertig(gut);
    };
    const uhr = setTimeout(ende(false), 10_000);
    el.onloadedmetadata = ende(true);
    el.onerror = ende(false);
    el.preload = 'metadata';
    el.src = adresse;
  });
}
