import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Reiseverwaltung, Budgetkategorien, Ausgabenerfassung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [reiseverwaltung, setReiseverwaltung] = useState<Reiseverwaltung[]>([]);
  const [budgetkategorien, setBudgetkategorien] = useState<Budgetkategorien[]>([]);
  const [ausgabenerfassung, setAusgabenerfassung] = useState<Ausgabenerfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [reiseverwaltungData, budgetkategorienData, ausgabenerfassungData] = await Promise.all([
        LivingAppsService.getReiseverwaltung(),
        LivingAppsService.getBudgetkategorien(),
        LivingAppsService.getAusgabenerfassung(),
      ]);
      setReiseverwaltung(reiseverwaltungData);
      setBudgetkategorien(budgetkategorienData);
      setAusgabenerfassung(ausgabenerfassungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [reiseverwaltungData, budgetkategorienData, ausgabenerfassungData] = await Promise.all([
          LivingAppsService.getReiseverwaltung(),
          LivingAppsService.getBudgetkategorien(),
          LivingAppsService.getAusgabenerfassung(),
        ]);
        setReiseverwaltung(reiseverwaltungData);
        setBudgetkategorien(budgetkategorienData);
        setAusgabenerfassung(ausgabenerfassungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const reiseverwaltungMap = useMemo(() => {
    const m = new Map<string, Reiseverwaltung>();
    reiseverwaltung.forEach(r => m.set(r.record_id, r));
    return m;
  }, [reiseverwaltung]);

  const budgetkategorienMap = useMemo(() => {
    const m = new Map<string, Budgetkategorien>();
    budgetkategorien.forEach(r => m.set(r.record_id, r));
    return m;
  }, [budgetkategorien]);

  return { reiseverwaltung, setReiseverwaltung, budgetkategorien, setBudgetkategorien, ausgabenerfassung, setAusgabenerfassung, loading, error, fetchAll, reiseverwaltungMap, budgetkategorienMap };
}