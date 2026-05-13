import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBudgetkategorien, enrichAusgabenerfassung } from '@/lib/enrich';
import type { EnrichedBudgetkategorien, EnrichedAusgabenerfassung } from '@/types/enriched';
import type { Reiseverwaltung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconPencil, IconTrash, IconMapPin, IconCalendar, IconWallet, IconReceipt, IconChevronRight, IconPlane, IconX } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ReiseverwaltungDialog } from '@/components/dialogs/ReiseverwaltungDialog';
import { BudgetkategorienDialog } from '@/components/dialogs/BudgetkategorienDialog';
import { AusgabenerfassungDialog } from '@/components/dialogs/AusgabenerfassungDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

const APPGROUP_ID = '6a04694856591f45a8e5cfcc';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const {
    reiseverwaltung, budgetkategorien, ausgabenerfassung,
    reiseverwaltungMap, budgetkategorienMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBudgetkategorien = enrichBudgetkategorien(budgetkategorien, { reiseverwaltungMap });
  const enrichedAusgabenerfassung = enrichAusgabenerfassung(ausgabenerfassung, { budgetkategorienMap, reiseverwaltungMap });

  const [selectedReiseId, setSelectedReiseId] = useState<string | null>(null);
  const [reiseDialogOpen, setReiseDialogOpen] = useState(false);
  const [editReise, setEditReise] = useState<Reiseverwaltung | null>(null);
  const [deleteReise, setDeleteReise] = useState<Reiseverwaltung | null>(null);

  const [katDialogOpen, setKatDialogOpen] = useState(false);
  const [editKat, setEditKat] = useState<EnrichedBudgetkategorien | null>(null);
  const [deleteKat, setDeleteKat] = useState<EnrichedBudgetkategorien | null>(null);

  const [ausgabeDialogOpen, setAusgabeDialogOpen] = useState(false);
  const [editAusgabe, setEditAusgabe] = useState<EnrichedAusgabenerfassung | null>(null);
  const [deleteAusgabe, setDeleteAusgabe] = useState<EnrichedAusgabenerfassung | null>(null);
  const [ausgabeKatId, setAusgabeKatId] = useState<string | null>(null);

  const selectedReise = useMemo(
    () => reiseverwaltung.find(r => r.record_id === selectedReiseId) ?? null,
    [reiseverwaltung, selectedReiseId]
  );

  const reiseKategorien = useMemo(
    () => enrichedBudgetkategorien.filter(k => {
      const id = extractRecordId(k.fields.reise_ref);
      return id === selectedReiseId;
    }),
    [enrichedBudgetkategorien, selectedReiseId]
  );

  const reiseAusgaben = useMemo(
    () => enrichedAusgabenerfassung.filter(a => {
      const id = extractRecordId(a.fields.reise_ausgabe_ref);
      return id === selectedReiseId;
    }),
    [enrichedAusgabenerfassung, selectedReiseId]
  );

  const gesamtAusgaben = useMemo(
    () => reiseAusgaben.reduce((sum, a) => sum + (a.fields.betrag ?? 0), 0),
    [reiseAusgaben]
  );

  const kategorieAusgaben = useMemo(() => {
    const map = new Map<string, number>();
    reiseAusgaben.forEach(a => {
      const katId = extractRecordId(a.fields.kategorie_ausgabe_ref);
      if (katId) map.set(katId, (map.get(katId) ?? 0) + (a.fields.betrag ?? 0));
    });
    return map;
  }, [reiseAusgaben]);

  const gesamtBudget = useMemo(
    () => selectedReise?.fields.gesamtbudget ?? reiseKategorien.reduce((s, k) => s + (k.fields.geplantes_budget ?? 0), 0),
    [selectedReise, reiseKategorien]
  );

  const restBudget = gesamtBudget - gesamtAusgaben;
  const budgetPct = gesamtBudget > 0 ? Math.min(100, (gesamtAusgaben / gesamtBudget) * 100) : 0;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Workflow-Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/reise-planen" className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary min-w-0 overflow-hidden">
          <IconPlane size={22} className="text-primary shrink-0" stroke={1.5} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground truncate">Reise planen</p>
            <p className="text-xs text-muted-foreground truncate">Neue Reise anlegen & Budgetkategorien definieren</p>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0" />
        </a>
        <a href="#/intents/ausgaben-erfassen" className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary min-w-0 overflow-hidden">
          <IconReceipt size={22} className="text-primary shrink-0" stroke={1.5} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground truncate">Ausgaben erfassen</p>
            <p className="text-xs text-muted-foreground truncate">Ausgaben buchen & Budget live verfolgen</p>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Urlaubs Budget Planer</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{reiseverwaltung.length} Reise{reiseverwaltung.length !== 1 ? 'n' : ''} geplant</p>
        </div>
        <Button onClick={() => { setEditReise(null); setReiseDialogOpen(true); }} className="shrink-0">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neue Reise
        </Button>
      </div>

      {/* Reise-Auswahl */}
      {reiseverwaltung.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4 rounded-2xl border border-dashed border-border bg-muted/30">
          <IconPlane size={48} className="text-muted-foreground" stroke={1.5} />
          <div className="text-center">
            <p className="font-medium text-foreground">Noch keine Reisen vorhanden</p>
            <p className="text-sm text-muted-foreground mt-1">Erstelle deine erste Reise, um das Budget zu planen.</p>
          </div>
          <Button onClick={() => { setEditReise(null); setReiseDialogOpen(true); }}>
            <IconPlus size={16} className="mr-1.5" />Erste Reise erstellen
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {reiseverwaltung.map(reise => {
            const isSelected = reise.record_id === selectedReiseId;
            const reiseAusgabenTotal = enrichedAusgabenerfassung
              .filter(a => extractRecordId(a.fields.reise_ausgabe_ref) === reise.record_id)
              .reduce((s, a) => s + (a.fields.betrag ?? 0), 0);
            const budget = reise.fields.gesamtbudget ?? 0;
            const pct = budget > 0 ? Math.min(100, (reiseAusgabenTotal / budget) * 100) : 0;
            const overBudget = reiseAusgabenTotal > budget && budget > 0;
            return (
              <div
                key={reise.record_id}
                onClick={() => setSelectedReiseId(isSelected ? null : reise.record_id)}
                className={`relative rounded-2xl border p-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                    : 'border-border bg-card hover:border-primary/40 hover:bg-accent/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">{reise.fields.reisename ?? '—'}</p>
                    {reise.fields.reiseziel && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <IconMapPin size={12} className="text-muted-foreground shrink-0" />
                        <span className="text-xs text-muted-foreground truncate">{reise.fields.reiseziel}</span>
                      </div>
                    )}
                    {(reise.fields.startdatum || reise.fields.enddatum) && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <IconCalendar size={12} className="text-muted-foreground shrink-0" />
                        <span className="text-xs text-muted-foreground">
                          {formatDate(reise.fields.startdatum)} – {formatDate(reise.fields.enddatum)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={e => { e.stopPropagation(); setEditReise(reise); setReiseDialogOpen(true); }}
                      className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <IconPencil size={14} />
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); setDeleteReise(reise); }}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </div>
                {budget > 0 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className={overBudget ? 'text-destructive font-medium' : 'text-muted-foreground'}>
                        {formatCurrency(reiseAusgabenTotal)} ausgegeben
                      </span>
                      <span className="text-muted-foreground">{formatCurrency(budget)}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${overBudget ? 'bg-destructive' : pct > 80 ? 'bg-amber-500' : 'bg-primary'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
                {isSelected && (
                  <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Detail-Ansicht der gewählten Reise */}
      {selectedReise && (
        <div className="space-y-6">
          {/* KPI-Karten */}
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h2 className="text-lg font-semibold text-foreground flex-1 min-w-0 truncate">
              {selectedReise.fields.reisename}
            </h2>
            <button
              onClick={() => setSelectedReiseId(null)}
              className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground transition-colors"
              title="Schließen"
            >
              <IconX size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              title="Gesamtbudget"
              value={gesamtBudget > 0 ? formatCurrency(gesamtBudget) : '—'}
              description={selectedReise.fields.waehrung?.label ?? 'Kein Budget'}
              icon={<IconWallet size={18} className="text-muted-foreground" />}
            />
            <StatCard
              title="Ausgegeben"
              value={formatCurrency(gesamtAusgaben)}
              description={`${Math.round(budgetPct)}% des Budgets`}
              icon={<IconReceipt size={18} className="text-muted-foreground" />}
            />
            <StatCard
              title="Verbleibend"
              value={gesamtBudget > 0 ? formatCurrency(restBudget) : '—'}
              description={restBudget < 0 ? 'Überbudget!' : 'noch verfügbar'}
              icon={<IconChevronRight size={18} className="text-muted-foreground" />}
            />
            <StatCard
              title="Ausgaben"
              value={String(reiseAusgaben.length)}
              description={`in ${reiseKategorien.length} Kategorie${reiseKategorien.length !== 1 ? 'n' : ''}`}
              icon={<IconReceipt size={18} className="text-muted-foreground" />}
            />
          </div>

          {/* Budget-Fortschrittsbalken gesamt */}
          {gesamtBudget > 0 && (
            <div className="bg-card border border-border rounded-2xl p-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium text-foreground">Budget-Übersicht</span>
                <span className={restBudget < 0 ? 'text-destructive font-semibold' : 'text-muted-foreground'}>
                  {formatCurrency(gesamtAusgaben)} / {formatCurrency(gesamtBudget)}
                </span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${budgetPct >= 100 ? 'bg-destructive' : budgetPct >= 80 ? 'bg-amber-500' : 'bg-primary'}`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Kategorien */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="font-semibold text-foreground">Budgetkategorien</h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setEditKat(null); setKatDialogOpen(true); }}
              >
                <IconPlus size={14} className="mr-1 shrink-0" />Kategorie
              </Button>
            </div>

            {reiseKategorien.length === 0 ? (
              <div className="flex flex-col items-center py-8 gap-2 rounded-2xl border border-dashed border-border bg-muted/20">
                <p className="text-sm text-muted-foreground">Noch keine Kategorien für diese Reise</p>
                <Button size="sm" variant="outline" onClick={() => { setEditKat(null); setKatDialogOpen(true); }}>
                  <IconPlus size={14} className="mr-1" />Kategorie hinzufügen
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {reiseKategorien.map(kat => {
                  const spent = kategorieAusgaben.get(kat.record_id) ?? 0;
                  const planned = kat.fields.geplantes_budget ?? 0;
                  const pct = planned > 0 ? Math.min(100, (spent / planned) * 100) : 0;
                  const over = spent > planned && planned > 0;
                  const label = kat.fields.benutzerdefinierte_kategorie || kat.fields.kategoriename?.label || '—';
                  const katAusgaben = reiseAusgaben.filter(
                    a => extractRecordId(a.fields.kategorie_ausgabe_ref) === kat.record_id
                  );
                  return (
                    <div key={kat.record_id} className="bg-card border border-border rounded-2xl p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground truncate">{label}</p>
                          <p className="text-xs text-muted-foreground">{katAusgaben.length} Ausgabe{katAusgaben.length !== 1 ? 'n' : ''}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => { setAusgabeKatId(kat.record_id); setEditAusgabe(null); setAusgabeDialogOpen(true); }}
                            className="p-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors"
                            title="Ausgabe erfassen"
                          >
                            <IconPlus size={14} />
                          </button>
                          <button
                            onClick={() => { setEditKat(kat); setKatDialogOpen(true); }}
                            className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <IconPencil size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteKat(kat)}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </div>
                      {planned > 0 && (
                        <div className="mt-3">
                          <div className="flex justify-between text-xs mb-1">
                            <span className={over ? 'text-destructive font-medium' : 'text-muted-foreground'}>
                              {formatCurrency(spent)}
                            </span>
                            <span className="text-muted-foreground">{formatCurrency(planned)}</span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${over ? 'bg-destructive' : pct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {planned === 0 && spent > 0 && (
                        <p className="text-xs text-muted-foreground mt-2">{formatCurrency(spent)} ausgegeben</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ausgaben-Liste */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="font-semibold text-foreground">Ausgaben</h3>
              <Button
                size="sm"
                onClick={() => { setAusgabeKatId(null); setEditAusgabe(null); setAusgabeDialogOpen(true); }}
              >
                <IconPlus size={14} className="mr-1 shrink-0" />Ausgabe erfassen
              </Button>
            </div>

            {reiseAusgaben.length === 0 ? (
              <div className="flex flex-col items-center py-8 gap-2 rounded-2xl border border-dashed border-border bg-muted/20">
                <p className="text-sm text-muted-foreground">Noch keine Ausgaben erfasst</p>
                <Button size="sm" onClick={() => { setAusgabeKatId(null); setEditAusgabe(null); setAusgabeDialogOpen(true); }}>
                  <IconPlus size={14} className="mr-1" />Erste Ausgabe erfassen
                </Button>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Datum</th>
                        <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Beschreibung</th>
                        <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Kategorie</th>
                        <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell">Zahlungsart</th>
                        <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Betrag</th>
                        <th className="px-4 py-2.5 w-20" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {reiseAusgaben
                        .slice()
                        .sort((a, b) => (b.fields.ausgabedatum ?? '').localeCompare(a.fields.ausgabedatum ?? ''))
                        .map(ausgabe => {
                          const katId = extractRecordId(ausgabe.fields.kategorie_ausgabe_ref);
                          const kat = katId ? budgetkategorienMap.get(katId) : null;
                          const katLabel = kat?.fields.benutzerdefinierte_kategorie || kat?.fields.kategoriename?.label || '—';
                          return (
                            <tr key={ausgabe.record_id} className="hover:bg-muted/20 transition-colors">
                              <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                                {formatDate(ausgabe.fields.ausgabedatum)}
                              </td>
                              <td className="px-4 py-2.5 text-foreground max-w-[180px]">
                                <span className="truncate block">{ausgabe.fields.beschreibung ?? '—'}</span>
                              </td>
                              <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                                {katLabel}
                              </td>
                              <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                                {ausgabe.fields.zahlungsmethode?.label ?? '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right font-semibold text-foreground whitespace-nowrap">
                                {formatCurrency(ausgabe.fields.betrag)}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => { setEditAusgabe(ausgabe); setAusgabeDialogOpen(true); }}
                                    className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                                  >
                                    <IconPencil size={14} />
                                  </button>
                                  <button
                                    onClick={() => setDeleteAusgabe(ausgabe)}
                                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                  >
                                    <IconTrash size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border bg-muted/20">
                        <td colSpan={4} className="px-4 py-2.5 text-sm font-semibold text-foreground">Gesamt</td>
                        <td className="px-4 py-2.5 text-right font-bold text-foreground">{formatCurrency(gesamtAusgaben)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialoge */}
      <ReiseverwaltungDialog
        open={reiseDialogOpen}
        onClose={() => { setReiseDialogOpen(false); setEditReise(null); }}
        onSubmit={async (fields) => {
          if (editReise) {
            await LivingAppsService.updateReiseverwaltungEntry(editReise.record_id, fields);
          } else {
            await LivingAppsService.createReiseverwaltungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editReise?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Reiseverwaltung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Reiseverwaltung']}
      />

      <BudgetkategorienDialog
        open={katDialogOpen}
        onClose={() => { setKatDialogOpen(false); setEditKat(null); }}
        onSubmit={async (fields) => {
          if (editKat) {
            await LivingAppsService.updateBudgetkategorienEntry(editKat.record_id, fields);
          } else {
            await LivingAppsService.createBudgetkategorienEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKat
          ? editKat.fields
          : selectedReiseId
            ? { reise_ref: createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId) }
            : undefined
        }
        reiseverwaltungList={reiseverwaltung}
        enablePhotoScan={AI_PHOTO_SCAN['Budgetkategorien']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Budgetkategorien']}
      />

      <AusgabenerfassungDialog
        open={ausgabeDialogOpen}
        onClose={() => { setAusgabeDialogOpen(false); setEditAusgabe(null); setAusgabeKatId(null); }}
        onSubmit={async (fields) => {
          if (editAusgabe) {
            await LivingAppsService.updateAusgabenerfassungEntry(editAusgabe.record_id, fields);
          } else {
            await LivingAppsService.createAusgabenerfassungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editAusgabe
          ? editAusgabe.fields
          : {
              reise_ausgabe_ref: selectedReiseId
                ? createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId)
                : undefined,
              kategorie_ausgabe_ref: ausgabeKatId
                ? createRecordUrl(APP_IDS.BUDGETKATEGORIEN, ausgabeKatId)
                : undefined,
            }
        }
        reiseverwaltungList={reiseverwaltung}
        budgetkategorienList={budgetkategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Ausgabenerfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausgabenerfassung']}
      />

      <ConfirmDialog
        open={!!deleteReise}
        title="Reise löschen"
        description={`„${deleteReise?.fields.reisename}" wirklich löschen? Alle zugehörigen Kategorien und Ausgaben bleiben erhalten.`}
        onConfirm={async () => {
          if (deleteReise) {
            await LivingAppsService.deleteReiseverwaltungEntry(deleteReise.record_id);
            if (selectedReiseId === deleteReise.record_id) setSelectedReiseId(null);
            fetchAll();
          }
          setDeleteReise(null);
        }}
        onClose={() => setDeleteReise(null)}
      />

      <ConfirmDialog
        open={!!deleteKat}
        title="Kategorie löschen"
        description={`Kategorie „${deleteKat?.fields.benutzerdefinierte_kategorie || deleteKat?.fields.kategoriename?.label}" wirklich löschen?`}
        onConfirm={async () => {
          if (deleteKat) {
            await LivingAppsService.deleteBudgetkategorienEntry(deleteKat.record_id);
            fetchAll();
          }
          setDeleteKat(null);
        }}
        onClose={() => setDeleteKat(null)}
      />

      <ConfirmDialog
        open={!!deleteAusgabe}
        title="Ausgabe löschen"
        description={`Ausgabe „${deleteAusgabe?.fields.beschreibung ?? formatCurrency(deleteAusgabe?.fields.betrag)}" wirklich löschen?`}
        onConfirm={async () => {
          if (deleteAusgabe) {
            await LivingAppsService.deleteAusgabenerfassungEntry(deleteAusgabe.record_id);
            fetchAll();
          }
          setDeleteAusgabe(null);
        }}
        onClose={() => setDeleteAusgabe(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
