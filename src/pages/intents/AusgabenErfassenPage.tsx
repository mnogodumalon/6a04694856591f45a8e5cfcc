import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { BudgetTracker } from '@/components/BudgetTracker';
import { AusgabenerfassungDialog } from '@/components/dialogs/AusgabenerfassungDialog';
import { BudgetkategorienDialog } from '@/components/dialogs/BudgetkategorienDialog';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Reiseverwaltung, Budgetkategorien, Ausgabenerfassung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { Button } from '@/components/ui/button';
import {
  IconPlus,
  IconReceipt,
  IconCurrencyEuro,
  IconAlertTriangle,
  IconChevronDown,
  IconChevronRight,
  IconMapPin,
  IconCalendar,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Reise auswählen' },
  { label: 'Kategorie & Ausgaben' },
  { label: 'Zusammenfassung' },
];

function formatCurrencyValue(amount: number | undefined, currency?: string): string {
  if (amount === undefined || amount === null) return '0,00';
  return amount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (currency ? ` ${currency}` : '');
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function AusgabenErfassenPage() {
  const [searchParams] = useSearchParams();
  const initialStep = parseInt(searchParams.get('step') ?? '1', 10);
  const initialReiseId = searchParams.get('reiseId') ?? null;

  const [currentStep, setCurrentStep] = useState<number>(
    initialStep >= 1 && initialStep <= 3 ? initialStep : 1
  );
  const [selectedReiseId, setSelectedReiseId] = useState<string | null>(initialReiseId);
  const [expandedKategorieId, setExpandedKategorieId] = useState<string | null>(null);
  const [ausgabeDialogOpen, setAusgabeDialogOpen] = useState(false);
  const [kategorieDialogOpen, setKategorieDialogOpen] = useState(false);
  const [activeKategorieId, setActiveKategorieId] = useState<string | null>(null);

  const { reiseverwaltung, budgetkategorien, ausgabenerfassung, loading, error, fetchAll } = useDashboardData();

  const selectedReise: Reiseverwaltung | undefined = useMemo(
    () => reiseverwaltung.find(r => r.record_id === selectedReiseId),
    [reiseverwaltung, selectedReiseId]
  );

  const kategorienFuerReise: Budgetkategorien[] = useMemo(() => {
    if (!selectedReiseId) return [];
    return budgetkategorien.filter(k => {
      const ref = k.fields.reise_ref;
      if (!ref) return false;
      try {
        return extractRecordId(ref) === selectedReiseId;
      } catch {
        return false;
      }
    });
  }, [budgetkategorien, selectedReiseId]);

  const ausgabenFuerReise: Ausgabenerfassung[] = useMemo(() => {
    if (!selectedReiseId) return [];
    return ausgabenerfassung.filter(a => {
      const ref = a.fields.reise_ausgabe_ref;
      if (!ref) return false;
      try {
        return extractRecordId(ref) === selectedReiseId;
      } catch {
        return false;
      }
    });
  }, [ausgabenerfassung, selectedReiseId]);

  const totalAusgaben: number = useMemo(
    () => ausgabenFuerReise.reduce((sum, a) => sum + (a.fields.betrag ?? 0), 0),
    [ausgabenFuerReise]
  );

  function getAusgabenFuerKategorie(kategorieId: string): Ausgabenerfassung[] {
    return ausgabenFuerReise.filter(a => {
      const ref = a.fields.kategorie_ausgabe_ref;
      if (!ref) return false;
      try {
        return extractRecordId(ref) === kategorieId;
      } catch {
        return false;
      }
    });
  }

  function handleSelectReise(id: string) {
    setSelectedReiseId(id);
    setExpandedKategorieId(null);
    setCurrentStep(2);
  }

  function handleOpenAusgabeDialog(kategorieId: string) {
    setActiveKategorieId(kategorieId);
    setAusgabeDialogOpen(true);
  }

  const waehrungLabel = selectedReise?.fields.waehrung?.label ?? '€';
  const gesamtbudget = selectedReise?.fields.gesamtbudget ?? 0;

  return (
    <IntentWizardShell
      title="Ausgaben erfassen"
      subtitle="Erfasse Ausgaben für deine Reise und behalte das Budget im Blick."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Reise auswählen */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <h2 className="text-base font-semibold">Welche Reise möchtest du abrechnen?</h2>
          <EntitySelectStep
            items={reiseverwaltung.map(r => ({
              id: r.record_id,
              title: r.fields.reisename ?? '(Ohne Name)',
              subtitle: [
                r.fields.reiseziel,
                r.fields.startdatum && r.fields.enddatum
                  ? `${formatDate(r.fields.startdatum)} – ${formatDate(r.fields.enddatum)}`
                  : r.fields.startdatum
                  ? formatDate(r.fields.startdatum)
                  : undefined,
              ]
                .filter(Boolean)
                .join(' | '),
              stats: r.fields.gesamtbudget !== undefined
                ? [{ label: 'Budget', value: formatCurrencyValue(r.fields.gesamtbudget, r.fields.waehrung?.label) }]
                : [],
              icon: <IconMapPin size={18} className="text-primary" stroke={1.5} />,
            }))}
            onSelect={handleSelectReise}
            searchPlaceholder="Reise suchen..."
            emptyIcon={<IconReceipt size={32} />}
            emptyText="Keine Reisen gefunden. Lege zuerst eine Reise an."
          />
        </div>
      )}

      {/* Step 2: Kategorie & Ausgaben */}
      {currentStep === 2 && selectedReise && (
        <div className="space-y-5">
          {/* Reise-Kontext-Karte */}
          <div className="border-l-4 border-primary bg-card rounded-xl p-4 flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-semibold text-sm truncate min-w-0">
                {selectedReise.fields.reisename ?? '(Ohne Name)'}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground shrink-0"
                onClick={() => setCurrentStep(1)}
              >
                Ändern
              </Button>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              {selectedReise.fields.reiseziel && (
                <span className="flex items-center gap-1">
                  <IconMapPin size={12} stroke={1.5} />
                  {selectedReise.fields.reiseziel}
                </span>
              )}
              {selectedReise.fields.startdatum && selectedReise.fields.enddatum && (
                <span className="flex items-center gap-1">
                  <IconCalendar size={12} stroke={1.5} />
                  {formatDate(selectedReise.fields.startdatum)} – {formatDate(selectedReise.fields.enddatum)}
                </span>
              )}
            </div>
          </div>

          {/* Gesamt-Budget-Tracker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Gesamtbudget</h3>
              {totalAusgaben > gesamtbudget && gesamtbudget > 0 && (
                <span className="flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                  <IconAlertTriangle size={13} stroke={2} />
                  Budget überschritten
                </span>
              )}
            </div>
            <BudgetTracker budget={gesamtbudget} booked={totalAusgaben} label={`Budget (${waehrungLabel})`} />
          </div>

          {/* Kategorie-Liste */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Kategorien</h3>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setKategorieDialogOpen(true)}
              >
                <IconPlus size={14} stroke={2} />
                Neue Kategorie
              </Button>
            </div>

            {kategorienFuerReise.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <IconReceipt size={32} className="mx-auto mb-3 opacity-30" stroke={1.5} />
                <p className="text-sm">Noch keine Kategorien für diese Reise.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => setKategorieDialogOpen(true)}
                >
                  <IconPlus size={14} />
                  Kategorie anlegen
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {kategorienFuerReise.map(kat => {
                  const ausgabenFuerKat = getAusgabenFuerKategorie(kat.record_id);
                  const summeKat = ausgabenFuerKat.reduce((s, a) => s + (a.fields.betrag ?? 0), 0);
                  const geplant = kat.fields.geplantes_budget ?? 0;
                  const katLabel =
                    kat.fields.kategoriename?.label ?? kat.fields.benutzerdefinierte_kategorie ?? '(Kategorie)';
                  const isExpanded = expandedKategorieId === kat.record_id;

                  return (
                    <div
                      key={kat.record_id}
                      className="border rounded-xl bg-card overflow-hidden"
                    >
                      {/* Kategorie-Header */}
                      <button
                        className="w-full text-left p-4 flex items-center gap-3"
                        onClick={() =>
                          setExpandedKategorieId(isExpanded ? null : kat.record_id)
                        }
                      >
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-medium text-sm truncate min-w-0">{katLabel}</span>
                            <span className="text-xs text-muted-foreground shrink-0">
                              {ausgabenFuerKat.length} Ausgabe{ausgabenFuerKat.length !== 1 ? 'n' : ''}
                            </span>
                          </div>
                          {geplant > 0 && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                  Ausgegeben:{' '}
                                  <span className={`font-semibold ${summeKat > geplant ? 'text-red-600' : 'text-foreground'}`}>
                                    {formatCurrencyValue(summeKat)}
                                  </span>
                                </span>
                                <span>von {formatCurrencyValue(geplant)}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    summeKat > geplant
                                      ? 'bg-red-500'
                                      : (geplant > 0 && summeKat / geplant >= 0.8)
                                      ? 'bg-amber-500'
                                      : 'bg-primary'
                                  }`}
                                  style={{
                                    width: `${geplant > 0 ? Math.min((summeKat / geplant) * 100, 100) : 0}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="shrink-0 text-muted-foreground">
                          {isExpanded ? (
                            <IconChevronDown size={16} stroke={2} />
                          ) : (
                            <IconChevronRight size={16} stroke={2} />
                          )}
                        </div>
                      </button>

                      {/* Ausgaben-Liste (Accordion) */}
                      {isExpanded && (
                        <div className="border-t bg-muted/30 px-4 pb-4 pt-3 space-y-3">
                          {ausgabenFuerKat.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-3">
                              Noch keine Ausgaben in dieser Kategorie.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {ausgabenFuerKat.map(ausgabe => (
                                <div
                                  key={ausgabe.record_id}
                                  className="flex items-start justify-between gap-2 rounded-lg bg-card border px-3 py-2"
                                >
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate min-w-0">
                                      {ausgabe.fields.beschreibung ?? '(Keine Beschreibung)'}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                                      {ausgabe.fields.ausgabedatum && (
                                        <span>{formatDate(ausgabe.fields.ausgabedatum)}</span>
                                      )}
                                      {ausgabe.fields.zahlungsmethode?.label && (
                                        <span>{ausgabe.fields.zahlungsmethode.label}</span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="font-semibold text-sm shrink-0 flex items-center gap-0.5">
                                    <IconCurrencyEuro size={13} stroke={2} className="text-muted-foreground" />
                                    {formatCurrencyValue(ausgabe.fields.betrag)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full gap-1.5 mt-1"
                            onClick={() => handleOpenAusgabeDialog(kat.record_id)}
                          >
                            <IconPlus size={14} stroke={2} />
                            Ausgabe hinzufügen
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(1)}>
              Zurück
            </Button>
            <Button onClick={() => setCurrentStep(3)}>
              Zur Zusammenfassung
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Zusammenfassung */}
      {currentStep === 3 && selectedReise && (
        <div className="space-y-5">
          {/* Reise-Kontext */}
          <div className="border-l-4 border-primary bg-card rounded-xl p-4 overflow-hidden">
            <p className="font-semibold text-sm truncate min-w-0">
              {selectedReise.fields.reisename ?? '(Ohne Name)'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {selectedReise.fields.reiseziel}
              {selectedReise.fields.startdatum && selectedReise.fields.enddatum
                ? ` | ${formatDate(selectedReise.fields.startdatum)} – ${formatDate(selectedReise.fields.enddatum)}`
                : ''}
            </p>
          </div>

          {/* Gesamt-Budget-Tracker */}
          <BudgetTracker
            budget={gesamtbudget}
            booked={totalAusgaben}
            label={`Gesamtbudget (${waehrungLabel})`}
          />

          {/* Kennzahlen */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">Gesamtbudget</p>
              <p className="text-lg font-bold">{formatCurrencyValue(gesamtbudget)}</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">Ausgegeben</p>
              <p className={`text-lg font-bold ${totalAusgaben > gesamtbudget && gesamtbudget > 0 ? 'text-red-600' : ''}`}>
                {formatCurrencyValue(totalAusgaben)}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">Verbleibend</p>
              <p className={`text-lg font-bold ${gesamtbudget - totalAusgaben < 0 ? 'text-red-600' : 'text-green-600'}`}>
                {formatCurrencyValue(gesamtbudget - totalAusgaben)}
              </p>
            </div>
          </div>

          {/* Warnung bei Budgetüberschreitung */}
          {totalAusgaben > gesamtbudget && gesamtbudget > 0 && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
              <IconAlertTriangle size={16} stroke={2} className="shrink-0" />
              <span>
                Das Gesamtbudget wurde um{' '}
                <strong>{formatCurrencyValue(totalAusgaben - gesamtbudget)}</strong> überschritten.
              </span>
            </div>
          )}

          {/* Kategorie-Aufschlüsselung */}
          {kategorienFuerReise.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Aufschlüsselung nach Kategorien</h3>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Kategorie</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground">Geplant</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground">Ausgegeben</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground">Differenz</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kategorienFuerReise.map(kat => {
                      const ausgabenFuerKat = getAusgabenFuerKategorie(kat.record_id);
                      const summeKat = ausgabenFuerKat.reduce((s, a) => s + (a.fields.betrag ?? 0), 0);
                      const geplant = kat.fields.geplantes_budget ?? 0;
                      const differenz = geplant - summeKat;
                      const katLabel =
                        kat.fields.kategoriename?.label ?? kat.fields.benutzerdefinierte_kategorie ?? '(Kategorie)';
                      return (
                        <tr key={kat.record_id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3 font-medium truncate max-w-[150px]">{katLabel}</td>
                          <td className="px-4 py-3 text-right text-muted-foreground">
                            {geplant > 0 ? formatCurrencyValue(geplant) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrencyValue(summeKat)}</td>
                          <td className={`px-4 py-3 text-right font-semibold ${
                            geplant === 0
                              ? 'text-muted-foreground'
                              : differenz >= 0
                              ? 'text-green-600'
                              : 'text-red-600'
                          }`}>
                            {geplant === 0 ? '—' : (differenz >= 0 ? '+' : '') + formatCurrencyValue(differenz)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setCurrentStep(2)}>
              Zurück
            </Button>
            <a href="#/">
              <Button>
                Fertig
              </Button>
            </a>
          </div>
        </div>
      )}

      {/* Ausgaben-Dialog */}
      <AusgabenerfassungDialog
        open={ausgabeDialogOpen}
        onClose={() => {
          setAusgabeDialogOpen(false);
          setActiveKategorieId(null);
        }}
        onSubmit={async (fields) => {
          await LivingAppsService.createAusgabenerfassungEntry(fields);
          await fetchAll();
        }}
        defaultValues={
          selectedReiseId && activeKategorieId
            ? {
                reise_ausgabe_ref: createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId),
                kategorie_ausgabe_ref: createRecordUrl(APP_IDS.BUDGETKATEGORIEN, activeKategorieId),
              }
            : selectedReiseId
            ? {
                reise_ausgabe_ref: createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId),
              }
            : undefined
        }
        reiseverwaltungList={reiseverwaltung}
        budgetkategorienList={budgetkategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Ausgabenerfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausgabenerfassung']}
      />

      {/* Budgetkategorien-Dialog */}
      <BudgetkategorienDialog
        open={kategorieDialogOpen}
        onClose={() => setKategorieDialogOpen(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createBudgetkategorienEntry(fields);
          await fetchAll();
        }}
        defaultValues={
          selectedReiseId
            ? {
                reise_ref: createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId),
              }
            : undefined
        }
        reiseverwaltungList={reiseverwaltung}
        enablePhotoScan={AI_PHOTO_SCAN['Budgetkategorien']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Budgetkategorien']}
      />
    </IntentWizardShell>
  );
}
