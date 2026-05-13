import type { EnrichedAusgabenerfassung, EnrichedBudgetkategorien } from '@/types/enriched';
import type { Ausgabenerfassung, Budgetkategorien, Reiseverwaltung } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface BudgetkategorienMaps {
  reiseverwaltungMap: Map<string, Reiseverwaltung>;
}

export function enrichBudgetkategorien(
  budgetkategorien: Budgetkategorien[],
  maps: BudgetkategorienMaps
): EnrichedBudgetkategorien[] {
  return budgetkategorien.map(r => ({
    ...r,
    reise_refName: resolveDisplay(r.fields.reise_ref, maps.reiseverwaltungMap, 'reisename'),
  }));
}

interface AusgabenerfassungMaps {
  budgetkategorienMap: Map<string, Budgetkategorien>;
  reiseverwaltungMap: Map<string, Reiseverwaltung>;
}

export function enrichAusgabenerfassung(
  ausgabenerfassung: Ausgabenerfassung[],
  maps: AusgabenerfassungMaps
): EnrichedAusgabenerfassung[] {
  return ausgabenerfassung.map(r => ({
    ...r,
    kategorie_ausgabe_refName: resolveDisplay(r.fields.kategorie_ausgabe_ref, maps.budgetkategorienMap, 'benutzerdefinierte_kategorie'),
    reise_ausgabe_refName: resolveDisplay(r.fields.reise_ausgabe_ref, maps.reiseverwaltungMap, 'reisename'),
  }));
}
