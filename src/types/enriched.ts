import type { Ausgabenerfassung, Budgetkategorien } from './app';

export type EnrichedBudgetkategorien = Budgetkategorien & {
  reise_refName: string;
};

export type EnrichedAusgabenerfassung = Ausgabenerfassung & {
  kategorie_ausgabe_refName: string;
  reise_ausgabe_refName: string;
};
