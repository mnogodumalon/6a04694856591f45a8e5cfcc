// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Reiseverwaltung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    reisename?: string;
    reiseziel?: string;
    startdatum?: string; // Format: YYYY-MM-DD oder ISO String
    enddatum?: string; // Format: YYYY-MM-DD oder ISO String
    gesamtbudget?: number;
    waehrung?: LookupValue;
    notizen?: string;
  };
}

export interface Budgetkategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategoriename?: LookupValue;
    benutzerdefinierte_kategorie?: string;
    geplantes_budget?: number;
    kategorie_notizen?: string;
    reise_ref?: string; // applookup -> URL zu 'Reiseverwaltung' Record
  };
}

export interface Ausgabenerfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie_ausgabe_ref?: string; // applookup -> URL zu 'Budgetkategorien' Record
    ausgabedatum?: string; // Format: YYYY-MM-DD oder ISO String
    reise_ausgabe_ref?: string; // applookup -> URL zu 'Reiseverwaltung' Record
    beschreibung?: string;
    betrag?: number;
    zahlungsmethode?: LookupValue;
    beleg?: string;
    ausgabe_notizen?: string;
  };
}

export const APP_IDS = {
  REISEVERWALTUNG: '6a04691e3d07716c6a3b4879',
  BUDGETKATEGORIEN: '6a046927c3e0d03c809f48ca',
  AUSGABENERFASSUNG: '6a046928777675df31e758b6',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'reiseverwaltung': {
    waehrung: [{ key: "usd", label: "US-Dollar ($)" }, { key: "gbp", label: "Britisches Pfund (£)" }, { key: "chf", label: "Schweizer Franken (CHF)" }, { key: "jpy", label: "Japanischer Yen (¥)" }, { key: "aud", label: "Australischer Dollar (AUD)" }, { key: "cad", label: "Kanadischer Dollar (CAD)" }, { key: "sek", label: "Schwedische Krone (SEK)" }, { key: "nok", label: "Norwegische Krone (NOK)" }, { key: "dkk", label: "Dänische Krone (DKK)" }, { key: "sonstige", label: "Sonstige" }, { key: "eur", label: "Euro (€)" }],
  },
  'budgetkategorien': {
    kategoriename: [{ key: "transport", label: "Transport" }, { key: "verpflegung", label: "Verpflegung" }, { key: "aktivitaeten", label: "Aktivitäten & Ausflüge" }, { key: "shopping", label: "Shopping" }, { key: "kommunikation", label: "Kommunikation" }, { key: "versicherung", label: "Versicherung" }, { key: "gesundheit", label: "Gesundheit" }, { key: "sonstiges", label: "Sonstiges" }, { key: "unterkunft", label: "Unterkunft" }],
  },
  'ausgabenerfassung': {
    zahlungsmethode: [{ key: "bargeld", label: "Bargeld" }, { key: "kreditkarte", label: "Kreditkarte" }, { key: "debitkarte", label: "Debitkarte" }, { key: "ueberweisung", label: "Überweisung" }, { key: "paypal", label: "PayPal" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'reiseverwaltung': {
    'reisename': 'string/text',
    'reiseziel': 'string/text',
    'startdatum': 'date/date',
    'enddatum': 'date/date',
    'gesamtbudget': 'number',
    'waehrung': 'lookup/select',
    'notizen': 'string/textarea',
  },
  'budgetkategorien': {
    'kategoriename': 'lookup/select',
    'benutzerdefinierte_kategorie': 'string/text',
    'geplantes_budget': 'number',
    'kategorie_notizen': 'string/textarea',
    'reise_ref': 'applookup/select',
  },
  'ausgabenerfassung': {
    'kategorie_ausgabe_ref': 'applookup/select',
    'ausgabedatum': 'date/date',
    'reise_ausgabe_ref': 'applookup/select',
    'beschreibung': 'string/text',
    'betrag': 'number',
    'zahlungsmethode': 'lookup/select',
    'beleg': 'file',
    'ausgabe_notizen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateReiseverwaltung = StripLookup<Reiseverwaltung['fields']>;
export type CreateBudgetkategorien = StripLookup<Budgetkategorien['fields']>;
export type CreateAusgabenerfassung = StripLookup<Ausgabenerfassung['fields']>;