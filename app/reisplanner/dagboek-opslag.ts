import { bouwBekendePlaatsen, vindDichtstbijzijndePlaats, type BekendePlaats } from './reisverhaal';

export type VerhaalBron = 'auto' | 'ai' | 'gebruiker';

export interface DagboekFoto {
  id?: string;
  naam: string;
  dataUrl: string;
  /** Lokale cameratijd uit EXIF als YYYY-MM-DDTHH:mm (zonder tijdzone). */
  genomenOp?: string;
  /** Dichtstbijzijnde bekende reisplaats; exacte GPS wordt niet bewaard. */
  locatieNaam?: string;
  locatieDagIdx?: number | null;
}

export interface DagboekMoment {
  id: string;
  type: 'hoogtepunt' | 'anekdote';
  titel?: string;
  tekst: string;
}

export interface DagboekItem {
  notitie: string;
  fotos: DagboekFoto[];
  verhaalBron?: VerhaalBron;
  momenten?: DagboekMoment[];
  /** Expliciete opt-in per album/dag voor lokaal uitlezen van foto-datum en -locatie. */
  exifGebruik?: boolean;
}

export type DagboekData = Record<string, DagboekItem>;

export interface DagboekLaadResultaat {
  dagboek: DagboekData;
  waarschuwing?: string;
  gemigreerd: boolean;
}

export interface DagboekFotoToevoegResultaat {
  fotos: DagboekFoto[];
  fouten: string[];
}

export interface DagboekFotoOpties {
  exifGebruik?: boolean;
  dagen?: unknown[];
  profiel?: unknown;
  huidigeDagIdx?: number;
}

interface FotoRecord {
  id: string;
  reisSleutel: string;
  dagSleutel: string;
  blob: Blob;
  naam: string;
  breedte: number;
  hoogte: number;
  toegevoegdOp: number;
  volgorde: number;
  genomenOp?: string;
  locatieNaam?: string;
  locatieDagIdx?: number | null;
}

interface AfgeleideExif {
  genomenOp?: string;
  locatieNaam?: string;
  locatieDagIdx?: number | null;
}

interface VerklaardeAfbeelding {
  bron: CanvasImageSource;
  breedte: number;
  hoogte: number;
  opruimen: () => void;
}

const DB_NAAM = 'roadxplorer-dagboek';
const DB_STORE = 'fotos';
const DB_VERSIE = 1;
const MAX_FOTOS_PER_DAG = 4;
const MAX_AFMETING_PX = 1280;
const JPEG_KWALITEIT = 0.8;
const MAX_BESTANDSGROOTTE_BYTES = 35 * 1024 * 1024;

function metaSleutel(reisSleutel: string): string {
  return `roadxplorer_dagboek_meta_${reisSleutel}`;
}

function legacySleutel(reisSleutel: string): string {
  return `roadxplorer_dagboek_${reisSleutel}`;
}

function isObject(waarde: unknown): waarde is Record<string, unknown> {
  return Boolean(waarde) && typeof waarde === 'object' && !Array.isArray(waarde);
}

function alsString(waarde: unknown): string {
  return typeof waarde === 'string' ? waarde : '';
}

function isVerhaalBron(waarde: unknown): waarde is VerhaalBron {
  return waarde === 'auto' || waarde === 'ai' || waarde === 'gebruiker';
}

function normaliseerMomenten(waarde: unknown): DagboekMoment[] {
  if (!Array.isArray(waarde)) return [];
  const uit: DagboekMoment[] = [];
  for (const ruw of waarde) {
    if (!isObject(ruw)) continue;
    const type = ruw.type === 'hoogtepunt' || ruw.type === 'anekdote' ? ruw.type : null;
    const tekst = alsString(ruw.tekst).trim();
    if (!type || !tekst) continue;
    const id = alsString(ruw.id) || `moment-${uit.length + 1}`;
    const titel = alsString(ruw.titel).trim();
    uit.push({ id, type, ...(titel ? { titel } : {}), tekst: tekst.slice(0, 1200) });
  }
  return uit.slice(0, 30);
}

function normaliseerMetadataItem(ruw: unknown): Omit<DagboekItem, 'fotos'> {
  if (!isObject(ruw)) return { notitie: '' };
  const notitie = alsString(ruw.notitie);
  const verhaalBron = isVerhaalBron(ruw.verhaalBron) ? ruw.verhaalBron : undefined;
  const momenten = normaliseerMomenten(ruw.momenten);
  return {
    notitie,
    ...(verhaalBron ? { verhaalBron } : {}),
    ...(momenten.length > 0 ? { momenten } : {}),
    ...(ruw.exifGebruik === true ? { exifGebruik: true } : {}),
  };
}

function leesJsonObjectVanLocalStorage(sleutel: string): Record<string, unknown> | null {
  try {
    const ruw = window.localStorage.getItem(sleutel);
    if (!ruw) return null;
    const parsed: unknown = JSON.parse(ruw);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function hashString(tekst: string): string {
  let hash = 5381;
  for (let i = 0; i < tekst.length; i += 1) {
    hash = ((hash << 5) + hash + tekst.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function maakId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // val terug op tijdgebaseerde id
  }
  return `foto-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function indexedDbBeschikbaar(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!indexedDbBeschikbaar()) {
      reject(new Error('IndexedDB is niet beschikbaar'));
      return;
    }
    const request = window.indexedDB.open(DB_NAAM, DB_VERSIE);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        const store = db.createObjectStore(DB_STORE, { keyPath: 'id' });
        store.createIndex('reisSleutel', 'reisSleutel', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Kan lokale fotostorage niet openen'));
  });
}

function wachtOpRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Lokale opslagbewerking mislukt'));
  });
}

function wachtOpTransactie(transactie: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transactie.oncomplete = () => resolve();
    transactie.onerror = () => reject(transactie.error || new Error('Lokale opslagtransactie mislukt'));
    transactie.onabort = () => reject(transactie.error || new Error('Lokale opslagtransactie afgebroken'));
  });
}

async function laadFotoRecordsVoorReis(reisSleutel: string): Promise<FotoRecord[]> {
  if (!indexedDbBeschikbaar()) return [];
  const db = await openDatabase();
  try {
    const transactie = db.transaction(DB_STORE, 'readonly');
    const store = transactie.objectStore(DB_STORE);
    const index = store.index('reisSleutel');
    const records = await wachtOpRequest(index.getAll(reisSleutel) as IDBRequest<FotoRecord[]>);
    return records.sort((a, b) => (a.volgorde - b.volgorde) || (a.toegevoegdOp - b.toegevoegdOp));
  } finally {
    db.close();
  }
}

async function bewaarFotoRecord(record: FotoRecord): Promise<void> {
  const db = await openDatabase();
  try {
    const transactie = db.transaction(DB_STORE, 'readwrite');
    transactie.objectStore(DB_STORE).put(record);
    await wachtOpTransactie(transactie);
  } finally {
    db.close();
  }
}

export function blobNaarDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Kan foto niet inlezen'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlNaarBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)?;base64,([\s\S]*)$/.exec(dataUrl);
  if (!match) throw new Error('Ongeldige foto-data');
  const mime = match[1] || 'image/jpeg';
  const binair = atob(match[2]);
  const bytes = new Uint8Array(binair.length);
  for (let i = 0; i < binair.length; i += 1) bytes[i] = binair.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function laadAfbeeldingVoorCanvas(file: Blob): Promise<VerklaardeAfbeelding> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      bron: bitmap,
      breedte: bitmap.width,
      hoogte: bitmap.height,
      opruimen: () => bitmap.close(),
    };
  } catch {
    // Safari/oudere browsers: val terug op HTMLImageElement.
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    const geladen = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Afbeelding kon niet worden gelezen'));
    });
    img.src = objectUrl;
    await geladen;
    return {
      bron: img,
      breedte: img.naturalWidth || img.width,
      hoogte: img.naturalHeight || img.height,
      opruimen: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (fout) {
    URL.revokeObjectURL(objectUrl);
    throw fout;
  }
}

async function verkleinAfbeelding(file: Blob): Promise<{ blob: Blob; breedte: number; hoogte: number }> {
  const afbeelding = await laadAfbeeldingVoorCanvas(file);
  try {
    if (!afbeelding.breedte || !afbeelding.hoogte) throw new Error('Afbeelding heeft geen geldige afmetingen');
    const schaal = Math.min(1, MAX_AFMETING_PX / Math.max(afbeelding.breedte, afbeelding.hoogte));
    const breedte = Math.max(1, Math.round(afbeelding.breedte * schaal));
    const hoogte = Math.max(1, Math.round(afbeelding.hoogte * schaal));
    const canvas = document.createElement('canvas');
    canvas.width = breedte;
    canvas.height = hoogte;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas niet beschikbaar');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, breedte, hoogte);
    context.drawImage(afbeelding.bron, 0, 0, breedte, hoogte);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((resultaat) => resolve(resultaat), 'image/jpeg', JPEG_KWALITEIT);
    });
    if (!blob) throw new Error('Afbeelding kon niet worden verkleind');
    return { blob, breedte, hoogte };
  } finally {
    afbeelding.opruimen();
  }
}

function getalUitExif(waarde: unknown): number | null {
  if (typeof waarde === 'number' && Number.isFinite(waarde)) return waarde;
  if (typeof waarde === 'string' && waarde.trim()) {
    const parsed = Number(waarde.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (Array.isArray(waarde) && waarde.length > 0) {
    const getallen = waarde.map((deel) => {
      if (typeof deel === 'number') return deel;
      const parsed = Number(String(deel).replace(',', '.'));
      return Number.isFinite(parsed) ? parsed : NaN;
    });
    if (getallen.every((getal) => Number.isFinite(getal))) {
      return getallen.reduce((som, getal, index) => som + getal / Math.pow(60, index), 0);
    }
  }
  return null;
}

function parseExifDatum(waarde: unknown): string | undefined {
  if (waarde instanceof Date && !Number.isNaN(waarde.getTime())) {
    const jaar = waarde.getFullYear();
    const maand = String(waarde.getMonth() + 1).padStart(2, '0');
    const dag = String(waarde.getDate()).padStart(2, '0');
    const uur = String(waarde.getHours()).padStart(2, '0');
    const minuut = String(waarde.getMinutes()).padStart(2, '0');
    return `${jaar}-${maand}-${dag}T${uur}:${minuut}`;
  }
  if (typeof waarde !== 'string') return undefined;
  const patroon = /(\d{4})[:\-/](\d{2})[:\-/](\d{2})[T\s](\d{2}):(\d{2})/;
  const match = waarde.match(patroon);
  if (!match) return undefined;
  const jaar = Number(match[1]);
  const maand = Number(match[2]);
  const dag = Number(match[3]);
  const uur = Number(match[4]);
  const minuut = Number(match[5]);
  if (maand < 1 || maand > 12 || dag < 1 || dag > 31 || uur > 23 || minuut > 59) return undefined;
  const controle = new Date(Date.UTC(jaar, maand - 1, dag));
  if (controle.getUTCFullYear() !== jaar || controle.getUTCMonth() !== maand - 1 || controle.getUTCDate() !== dag) return undefined;
  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`;
}

async function leesAfgeleideExif(file: File, plaatsen: BekendePlaats[], voorkeurDagIdx?: number): Promise<AfgeleideExif> {
  try {
    const exifr = await import('exifr');
    const data: unknown = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      ifd1: false,
      interop: false,
      makerNote: false,
      userComment: false,
      xmp: false,
      icc: false,
      iptc: false,
      jfif: false,
      ihdr: false,
      translateKeys: true,
      reviveValues: false,
      sanitize: true,
    });
    if (!data || typeof data !== 'object') return {};
    const tags = data as Record<string, unknown>;
    const genomenOp = parseExifDatum(tags.DateTimeOriginal ?? tags.CreateDate ?? tags.DateTime);
    const gpsObj = tags.gps && typeof tags.gps === 'object' ? tags.gps as Record<string, unknown> : null;
    const lat = getalUitExif(tags.latitude ?? tags.GPSLatitude ?? gpsObj?.latitude);
    const lng = getalUitExif(tags.longitude ?? tags.GPSLongitude ?? gpsObj?.longitude);
    let locatieNaam: string | undefined;
    let locatieDagIdx: number | null | undefined;
    if (lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0) && plaatsen.length > 0) {
      const dichtstbij = vindDichtstbijzijndePlaats({ lat, lng }, plaatsen, 30, voorkeurDagIdx);
      if (dichtstbij) {
        locatieNaam = dichtstbij.plaats.naam;
        locatieDagIdx = dichtstbij.plaats.dagIdx;
      }
    }
    return {
      ...(genomenOp ? { genomenOp } : {}),
      ...(locatieNaam ? { locatieNaam, locatieDagIdx: locatieDagIdx ?? null } : {}),
    };
  } catch {
    return {};
  }
}

function bouwLegacyFotos(data: Record<string, unknown>): Record<string, DagboekFoto[]> {
  const uit: Record<string, DagboekFoto[]> = {};
  for (const [dagSleutel, ruw] of Object.entries(data)) {
    if (!isObject(ruw) || !Array.isArray(ruw.fotos)) continue;
    const fotos: DagboekFoto[] = [];
    for (const foto of ruw.fotos) {
      if (!isObject(foto)) continue;
      const dataUrl = alsString(foto.dataUrl);
      if (!dataUrl.startsWith('data:image/')) continue;
      fotos.push({ naam: alsString(foto.naam) || `Foto ${fotos.length + 1}`, dataUrl });
      if (fotos.length >= MAX_FOTOS_PER_DAG) break;
    }
    if (fotos.length > 0) uit[dagSleutel] = fotos;
  }
  return uit;
}

function metadataVanDagboek(dagboek: DagboekData): Record<string, Omit<DagboekItem, 'fotos'>> {
  const uit: Record<string, Omit<DagboekItem, 'fotos'>> = {};
  for (const [sleutel, item] of Object.entries(dagboek)) {
    const notitie = alsString(item?.notitie);
    const verhaalBron = isVerhaalBron(item?.verhaalBron) ? item.verhaalBron : undefined;
    const momenten = normaliseerMomenten(item?.momenten);
    uit[sleutel] = {
      notitie,
      ...(verhaalBron ? { verhaalBron } : {}),
      ...(momenten.length > 0 ? { momenten } : {}),
      ...(item?.exifGebruik === true ? { exifGebruik: true } : {}),
    };
  }
  return uit;
}

export function bewaarDagboekMetadata(reisSleutel: string, dagboek: DagboekData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(metaSleutel(reisSleutel), JSON.stringify(metadataVanDagboek(dagboek)));
    return true;
  } catch {
    return false;
  }
}

export async function laadDagboekLokaal(reisSleutel: string): Promise<DagboekLaadResultaat> {
  if (typeof window === 'undefined') return { dagboek: {}, gemigreerd: false };
  const metaRuw = leesJsonObjectVanLocalStorage(metaSleutel(reisSleutel));
  const legacyRuw = leesJsonObjectVanLocalStorage(legacySleutel(reisSleutel));
  const bron = metaRuw || legacyRuw || {};
  const legacyFotos = legacyRuw ? bouwLegacyFotos(legacyRuw) : {};
  const dagboek: DagboekData = {};
  for (const [sleutel, ruw] of Object.entries(bron)) {
    dagboek[sleutel] = { ...normaliseerMetadataItem(ruw), fotos: [] };
  }
  for (const sleutel of Object.keys(legacyFotos)) {
    if (!dagboek[sleutel]) dagboek[sleutel] = { notitie: '', fotos: [] };
  }

  if (!indexedDbBeschikbaar()) {
    for (const [sleutel, fotos] of Object.entries(legacyFotos)) {
      dagboek[sleutel].fotos = fotos;
    }
    return {
      dagboek,
      gemigreerd: false,
      waarschuwing: Object.keys(legacyFotos).length > 0
        ? 'Lokale fotostorage is niet beschikbaar; bestaande foto\'s blijven voorlopig lokaal in de oude opslag.'
        : undefined,
    };
  }

  let waarschuwing: string | undefined;
  let gemigreerd = false;
  let records: FotoRecord[] = [];
  try {
    records = await laadFotoRecordsVoorReis(reisSleutel);
    const bestaandeIds = new Set(records.map((record) => record.id));
    const legacyNoGelukt = new Set<string>();
    for (const [dagSleutel, fotos] of Object.entries(legacyFotos)) {
      for (let i = 0; i < fotos.length; i += 1) {
        const foto = fotos[i];
        const id = `legacy-${hashString(`${reisSleutel}|${dagSleutel}|${i}|${foto.dataUrl.slice(0, 180)}`)}`;
        if (bestaandeIds.has(id)) continue;
        try {
          const blob = dataUrlNaarBlob(foto.dataUrl);
          const record: FotoRecord = {
            id,
            reisSleutel,
            dagSleutel,
            blob,
            naam: foto.naam || `Foto ${i + 1}`,
            breedte: 0,
            hoogte: 0,
            toegevoegdOp: Date.now() + i,
            volgorde: i,
          };
          await bewaarFotoRecord(record);
          records.push(record);
          bestaandeIds.add(id);
          gemigreerd = true;
        } catch {
          legacyNoGelukt.add(dagSleutel);
        }
      }
    }
    for (const [dagSleutel, fotos] of Object.entries(legacyFotos)) {
      if (legacyNoGelukt.has(dagSleutel)) {
        dagboek[dagSleutel].fotos = fotos;
      }
    }
    if (legacyNoGelukt.size > 0) {
      waarschuwing = 'Niet alle oude dagboekfoto\'s konden naar de lokale fotostorage worden verplaatst.';
    }
    if (gemigreerd) {
      try {
        window.localStorage.removeItem(legacySleutel(reisSleutel));
      } catch {
        // oude opslag mag blijven staan als verwijderen niet lukt
      }
      bewaarDagboekMetadata(reisSleutel, dagboek);
    } else if (legacyRuw && legacyNoGelukt.size === 0) {
      try {
        window.localStorage.removeItem(legacySleutel(reisSleutel));
      } catch {
        // negeren
      }
      bewaarDagboekMetadata(reisSleutel, dagboek);
    }
  } catch {
    waarschuwing = 'Lokale fotostorage kon niet worden gelezen; foto\'s worden deze sessie niet getoond.';
  }

  const perDag: Record<string, DagboekFoto[]> = {};
  for (const record of records) {
    if (!perDag[record.dagSleutel]) perDag[record.dagSleutel] = [];
    if (perDag[record.dagSleutel].length >= MAX_FOTOS_PER_DAG) continue;
    try {
      const dataUrl = await blobNaarDataUrl(record.blob);
      perDag[record.dagSleutel].push({
        id: record.id,
        naam: record.naam || 'Foto',
        dataUrl,
        ...(record.genomenOp ? { genomenOp: record.genomenOp } : {}),
        ...(record.locatieNaam ? { locatieNaam: record.locatieNaam } : {}),
        ...(record.locatieDagIdx !== undefined && record.locatieDagIdx !== null ? { locatieDagIdx: record.locatieDagIdx } : {}),
      });
    } catch {
      waarschuwing = 'Een lokaal opgeslagen foto kon niet worden geladen.';
    }
  }
  for (const [sleutel, fotos] of Object.entries(perDag)) {
    if (dagboek[sleutel]) dagboek[sleutel].fotos = fotos;
  }
  return { dagboek, waarschuwing, gemigreerd };
}

export async function voegDagboekFotosToe(
  reisSleutel: string,
  dagSleutel: string,
  files: FileList | File[],
  bestaandAantal: number,
  opties: DagboekFotoOpties = {}
): Promise<DagboekFotoToevoegResultaat> {
  const gekozen = Array.from(files);
  const beschikbaar = Math.max(0, MAX_FOTOS_PER_DAG - bestaandAantal);
  if (gekozen.length === 0) return { fotos: [], fouten: [] };
  if (beschikbaar === 0) return { fotos: [], fouten: ['Maximaal 4 foto\'s per dag.'] };
  if (!indexedDbBeschikbaar()) {
    return { fotos: [], fouten: ['Lokale fotostorage is niet beschikbaar in deze browser.'] };
  }

  const exifGebruik = opties.exifGebruik === true;
  const plaatsen = exifGebruik ? bouwBekendePlaatsen(opties.dagen || [], opties.profiel) : [];
  const fotos: DagboekFoto[] = [];
  const fouten: string[] = [];
  if (gekozen.length > beschikbaar) fouten.push(`Maximaal 4 foto's per dag; ${gekozen.length - beschikbaar} foto('s) zijn niet toegevoegd.`);
  for (const file of gekozen.slice(0, beschikbaar)) {
    if (file.type && !file.type.startsWith('image/')) {
      fouten.push(`${file.name}: dit is geen afbeelding.`);
      continue;
    }
    if (file.size > MAX_BESTANDSGROOTTE_BYTES) {
      fouten.push(`${file.name}: bestand is groter dan 35 MB.`);
      continue;
    }
    try {
      const afgeleid = exifGebruik ? await leesAfgeleideExif(file, plaatsen, opties.huidigeDagIdx) : {};
      const verkleind = await verkleinAfbeelding(file);
      const id = maakId();
      const volgorde = bestaandAantal + fotos.length;
      const record: FotoRecord = {
        id,
        reisSleutel,
        dagSleutel,
        blob: verkleind.blob,
        naam: `Foto ${volgorde + 1}`,
        breedte: verkleind.breedte,
        hoogte: verkleind.hoogte,
        toegevoegdOp: Date.now(),
        volgorde,
        ...(afgeleid.genomenOp ? { genomenOp: afgeleid.genomenOp } : {}),
        ...(afgeleid.locatieNaam ? { locatieNaam: afgeleid.locatieNaam, locatieDagIdx: afgeleid.locatieDagIdx ?? null } : {}),
      };
      await bewaarFotoRecord(record);
      const dataUrl = await blobNaarDataUrl(verkleind.blob);
      fotos.push({
        id,
        naam: record.naam,
        dataUrl,
        ...(record.genomenOp ? { genomenOp: record.genomenOp } : {}),
        ...(record.locatieNaam ? { locatieNaam: record.locatieNaam, locatieDagIdx: record.locatieDagIdx ?? null } : {}),
      });
    } catch {
      fouten.push('Een afbeelding kon niet worden verwerkt. Gebruik JPG, PNG of WebP.');
    }
  }
  return { fotos, fouten };
}

export async function wisExifGegevensVoorDag(reisSleutel: string, dagSleutel: string): Promise<void> {
  if (!indexedDbBeschikbaar()) return;
  const records = await laadFotoRecordsVoorReis(reisSleutel);
  const teWissen = records.filter((record) => record.dagSleutel === dagSleutel && (record.genomenOp || record.locatieNaam || record.locatieDagIdx !== undefined));
  if (teWissen.length === 0) return;
  const db = await openDatabase();
  try {
    const transactie = db.transaction(DB_STORE, 'readwrite');
    const store = transactie.objectStore(DB_STORE);
    for (const record of teWissen) {
      const kopie: FotoRecord = { ...record };
      delete kopie.genomenOp;
      delete kopie.locatieNaam;
      delete kopie.locatieDagIdx;
      store.put(kopie);
    }
    await wachtOpTransactie(transactie);
  } finally {
    db.close();
  }
}

export async function verplaatsDagboekFoto(
  fotoId: string,
  reisSleutel: string,
  nieuweDagSleutel: string
): Promise<{ ok: boolean; fout?: string }> {
  if (!fotoId || !indexedDbBeschikbaar()) return { ok: false, fout: 'Lokale fotostorage is niet beschikbaar.' };
  const records = await laadFotoRecordsVoorReis(reisSleutel);
  const record = records.find((item) => item.id === fotoId);
  if (!record) return { ok: false, fout: 'Foto niet gevonden.' };
  if (record.dagSleutel === nieuweDagSleutel) return { ok: true };
  const doelRecords = records.filter((item) => item.dagSleutel === nieuweDagSleutel && item.id !== fotoId);
  if (doelRecords.length >= MAX_FOTOS_PER_DAG) {
    return { ok: false, fout: 'De doeldag heeft al 4 foto\'s.' };
  }
  const volgendeVolgorde = doelRecords.reduce((max, item) => Math.max(max, item.volgorde), -1) + 1;
  await bewaarFotoRecord({ ...record, dagSleutel: nieuweDagSleutel, volgorde: volgendeVolgorde });
  return { ok: true };
}

export async function verwijderDagboekFoto(id: string): Promise<void> {
  if (!id || !indexedDbBeschikbaar()) return;
  const db = await openDatabase();
  try {
    const transactie = db.transaction(DB_STORE, 'readwrite');
    transactie.objectStore(DB_STORE).delete(id);
    await wachtOpTransactie(transactie);
  } finally {
    db.close();
  }
}

export async function verwijderDagboekFotosVoorDag(reisSleutel: string, dagSleutel: string): Promise<void> {
  if (!indexedDbBeschikbaar()) return;
  const db = await openDatabase();
  try {
    const records = await laadFotoRecordsVoorReis(reisSleutel);
    const teVerwijderen = records.filter((record) => record.dagSleutel === dagSleutel);
    if (teVerwijderen.length === 0) return;
    const transactie = db.transaction(DB_STORE, 'readwrite');
    const store = transactie.objectStore(DB_STORE);
    teVerwijderen.forEach((record) => store.delete(record.id));
    await wachtOpTransactie(transactie);
  } finally {
    db.close();
  }
}
