import { useState, useEffect, useMemo } from 'react';
import type { Reiseverwaltung, Budgetkategorien } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { useDashboardData } from '@/hooks/useDashboardData';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { BudgetTracker } from '@/components/BudgetTracker';
import { ReiseverwaltungDialog } from '@/components/dialogs/ReiseverwaltungDialog';
import { BudgetkategorienDialog } from '@/components/dialogs/BudgetkategorienDialog';
import { Button } from '@/components/ui/button';
import {
  IconPlus,
  IconMapPin,
  IconCalendar,
  IconCurrencyEuro,
  IconChevronRight,
  IconAlertTriangle,
  IconCheck,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Reise wählen' },
  { label: 'Budgetkategorien' },
  { label: 'Zusammenfassung' },
];

function getInitialStep(): number {
  const params = new URLSearchParams(window.location.search);
  const stepParam = parseInt(params.get('step') ?? '', 10);
  if (stepParam >= 1 && stepParam <= 3) return stepParam;
  return 1;
}

function getInitialReiseId(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('reiseId') ?? null;
}

export default function ReisePlanenPage() {
  const { reiseverwaltung, budgetkategorien, loading, error, fetchAll } = useDashboardData();

  const [currentStep, setCurrentStep] = useState<number>(getInitialStep);
  const [selectedReiseId, setSelectedReiseId] = useState<string | null>(getInitialReiseId);
  const [reiseDialogOpen, setReiseDialogOpen] = useState(false);
  const [kategorieDialogOpen, setKategorieDialogOpen] = useState(false);

  // Sync reiseId URL param when selection changes
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (selectedReiseId) {
      params.set('reiseId', selectedReiseId);
    } else {
      params.delete('reiseId');
    }
    const newUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
    window.history.replaceState(null, '', newUrl);
  }, [selectedReiseId]);

  const selectedReise: Reiseverwaltung | undefined = useMemo(
    () => reiseverwaltung.find(r => r.record_id === selectedReiseId),
    [reiseverwaltung, selectedReiseId]
  );

  const linkedKategorien: Budgetkategorien[] = useMemo(() => {
    if (!selectedReiseId) return [];
    return budgetkategorien.filter(k => {
      const ref = k.fields.reise_ref;
      if (!ref) return false;
      return extractRecordId(ref) === selectedReiseId;
    });
  }, [budgetkategorien, selectedReiseId]);

  const totalKategorienBudget = useMemo(
    () => linkedKategorien.reduce((sum, k) => sum + (k.fields.geplantes_budget ?? 0), 0),
    [linkedKategorien]
  );

  const gesamtbudget = selectedReise?.fields.gesamtbudget ?? 0;
  const waehrungLabel = selectedReise?.fields.waehrung?.label ?? '';
  const budgetUeberschritten = totalKategorienBudget > gesamtbudget && gesamtbudget > 0;

  function handleSelectReise(id: string) {
    setSelectedReiseId(id);
    setCurrentStep(2);
  }

  async function handleCreateReise(fields: Reiseverwaltung['fields']) {
    const result = await LivingAppsService.createReiseverwaltungEntry(fields);
    await fetchAll();
    // Auto-select the newly created trip
    const entries = Object.entries(result as Record<string, unknown>);
    if (entries.length > 0) {
      const newId = entries[0][0];
      setSelectedReiseId(newId);
      setCurrentStep(2);
    }
  }

  async function handleCreateKategorie(fields: Budgetkategorien['fields']) {
    await LivingAppsService.createBudgetkategorienEntry(fields);
    await fetchAll();
  }

  function formatDate(d?: string) {
    if (!d) return '–';
    const parts = d.split('-');
    if (parts.length !== 3) return d;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function getKategorieName(k: Budgetkategorien): string {
    if (k.fields.benutzerdefinierte_kategorie) return k.fields.benutzerdefinierte_kategorie;
    return k.fields.kategoriename?.label ?? '–';
  }

  const reiseSelectItems = reiseverwaltung.map(r => ({
    id: r.record_id,
    title: r.fields.reisename ?? '(Ohne Name)',
    subtitle: [
      r.fields.reiseziel,
      r.fields.startdatum && r.fields.enddatum
        ? `${formatDate(r.fields.startdatum)} – ${formatDate(r.fields.enddatum)}`
        : r.fields.startdatum
        ? `ab ${formatDate(r.fields.startdatum)}`
        : undefined,
    ]
      .filter(Boolean)
      .join(' | '),
    stats:
      r.fields.gesamtbudget != null
        ? [{ label: 'Budget', value: `${r.fields.gesamtbudget.toLocaleString('de-DE')} ${r.fields.waehrung?.label ?? ''}`.trim() }]
        : undefined,
  }));

  const kategorieDefaultValues: Budgetkategorien['fields'] | undefined = selectedReiseId
    ? { reise_ref: createRecordUrl(APP_IDS.REISEVERWALTUNG, selectedReiseId) }
    : undefined;

  return (
    <IntentWizardShell
      title="Reise planen"
      subtitle="Erstelle deine Reise und plane die Budgetkategorien Schritt für Schritt."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Reise auswählen oder erstellen */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold mb-1">Reise auswählen oder erstellen</h2>
            <p className="text-sm text-muted-foreground">
              Wähle eine bestehende Reise aus oder lege eine neue an.
            </p>
          </div>

          <EntitySelectStep
            items={reiseSelectItems}
            onSelect={handleSelectReise}
            searchPlaceholder="Reise suchen..."
            emptyIcon={<IconMapPin size={32} />}
            emptyText="Noch keine Reisen vorhanden. Erstelle deine erste Reise!"
            createLabel="Neue Reise anlegen"
            onCreateNew={() => setReiseDialogOpen(true)}
            createDialog={
              <ReiseverwaltungDialog
                open={reiseDialogOpen}
                onClose={() => setReiseDialogOpen(false)}
                onSubmit={handleCreateReise}
                enablePhotoScan={AI_PHOTO_SCAN['Reiseverwaltung']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Reiseverwaltung']}
              />
            }
          />
        </div>
      )}

      {/* Step 2: Budgetkategorien planen */}
      {currentStep === 2 && (
        <div className="space-y-4">
          {/* Context card */}
          {selectedReise && (
            <div className="border-l-4 border-primary bg-card rounded-r-xl p-4 overflow-hidden">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">
                Ausgewählte Reise
              </p>
              <p className="font-semibold text-base truncate min-w-0">
                {selectedReise.fields.reisename ?? '(Ohne Name)'}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                {selectedReise.fields.reiseziel && (
                  <span className="text-sm text-muted-foreground flex items-center gap-1 min-w-0">
                    <IconMapPin size={13} stroke={2} className="shrink-0" />
                    <span className="truncate">{selectedReise.fields.reiseziel}</span>
                  </span>
                )}
                {selectedReise.fields.startdatum && (
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <IconCalendar size={13} stroke={2} className="shrink-0" />
                    {formatDate(selectedReise.fields.startdatum)}
                    {selectedReise.fields.enddatum && ` – ${formatDate(selectedReise.fields.enddatum)}`}
                  </span>
                )}
                {selectedReise.fields.gesamtbudget != null && (
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <IconCurrencyEuro size={13} stroke={2} className="shrink-0" />
                    {selectedReise.fields.gesamtbudget.toLocaleString('de-DE')} {waehrungLabel}
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            <h2 className="text-lg font-semibold mb-1">Budgetkategorien planen</h2>
            <p className="text-sm text-muted-foreground">
              Füge Budgetkategorien für deine Reise hinzu und verteile dein Budget.
            </p>
          </div>

          {/* Budget tracker */}
          <BudgetTracker
            budget={gesamtbudget}
            booked={totalKategorienBudget}
            label="Budgetverteilung"
          />

          {/* Existing categories */}
          {linkedKategorien.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">
                Kategorien ({linkedKategorien.length})
              </p>
              <div className="space-y-2">
                {linkedKategorien.map(k => (
                  <div
                    key={k.record_id}
                    className="flex items-center justify-between gap-3 p-4 rounded-xl border bg-card overflow-hidden"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{getKategorieName(k)}</p>
                      {k.fields.kategorie_notizen && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {k.fields.kategorie_notizen}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold">
                        {(k.fields.geplantes_budget ?? 0).toLocaleString('de-DE')}
                        {waehrungLabel && <span className="text-xs text-muted-foreground ml-1">{waehrungLabel}</span>}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {linkedKategorien.length === 0 && (
            <div className="text-center py-8 text-muted-foreground rounded-xl border border-dashed">
              <IconCurrencyEuro size={32} className="mx-auto mb-2 opacity-30" stroke={1.5} />
              <p className="text-sm">Noch keine Kategorien angelegt.</p>
              <p className="text-xs mt-1">Füge Kategorien hinzu, um dein Budget aufzuteilen.</p>
            </div>
          )}

          {/* Add category button */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setKategorieDialogOpen(true)}
          >
            <IconPlus size={16} className="mr-2" />
            Kategorie hinzufügen
          </Button>

          <BudgetkategorienDialog
            open={kategorieDialogOpen}
            onClose={() => setKategorieDialogOpen(false)}
            onSubmit={handleCreateKategorie}
            defaultValues={kategorieDefaultValues}
            reiseverwaltungList={reiseverwaltung}
            enablePhotoScan={AI_PHOTO_SCAN['Budgetkategorien']}
            enablePhotoLocation={AI_PHOTO_LOCATION['Budgetkategorien']}
          />

          {/* Navigation buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              className="flex-1"
            >
              Zurück
            </Button>
            <Button
              onClick={() => setCurrentStep(3)}
              className="flex-1"
            >
              Weiter
              <IconChevronRight size={16} className="ml-2" stroke={2} />
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Zusammenfassung */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold mb-1">Zusammenfassung</h2>
            <p className="text-sm text-muted-foreground">
              Überprüfe deine Reiseplanung und schließe den Vorgang ab.
            </p>
          </div>

          {/* Trip details */}
          {selectedReise && (
            <div className="rounded-xl border bg-card p-4 space-y-3 overflow-hidden">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
                Reisedetails
              </p>
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span className="text-sm text-muted-foreground shrink-0">Reisename</span>
                  <span className="text-sm font-medium text-right truncate min-w-0">
                    {selectedReise.fields.reisename ?? '–'}
                  </span>
                </div>
                {selectedReise.fields.reiseziel && (
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <span className="text-sm text-muted-foreground shrink-0">Reiseziel</span>
                    <span className="text-sm font-medium text-right truncate min-w-0">
                      {selectedReise.fields.reiseziel}
                    </span>
                  </div>
                )}
                {(selectedReise.fields.startdatum || selectedReise.fields.enddatum) && (
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <span className="text-sm text-muted-foreground shrink-0">Zeitraum</span>
                    <span className="text-sm font-medium text-right">
                      {formatDate(selectedReise.fields.startdatum)} – {formatDate(selectedReise.fields.enddatum)}
                    </span>
                  </div>
                )}
                {selectedReise.fields.gesamtbudget != null && (
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <span className="text-sm text-muted-foreground shrink-0">Gesamtbudget</span>
                    <span className="text-sm font-semibold text-right">
                      {selectedReise.fields.gesamtbudget.toLocaleString('de-DE')}
                      {waehrungLabel && <span className="text-muted-foreground font-normal ml-1">{waehrungLabel}</span>}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Category list */}
          {linkedKategorien.length > 0 && (
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b bg-muted/30">
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
                  Budgetkategorien ({linkedKategorien.length})
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left px-4 py-2 font-medium text-muted-foreground">Kategorie</th>
                      <th className="text-right px-4 py-2 font-medium text-muted-foreground">Budget</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linkedKategorien.map(k => (
                      <tr key={k.record_id} className="border-b last:border-0">
                        <td className="px-4 py-3 font-medium truncate max-w-[200px]">
                          {getKategorieName(k)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {(k.fields.geplantes_budget ?? 0).toLocaleString('de-DE')}
                          {waehrungLabel && (
                            <span className="text-xs text-muted-foreground ml-1">{waehrungLabel}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/30">
                      <td className="px-4 py-3 font-semibold">Gesamt geplant</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {totalKategorienBudget.toLocaleString('de-DE')}
                        {waehrungLabel && (
                          <span className="text-xs text-muted-foreground font-normal ml-1">{waehrungLabel}</span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {linkedKategorien.length === 0 && (
            <div className="text-center py-6 text-muted-foreground rounded-xl border border-dashed">
              <p className="text-sm">Keine Budgetkategorien definiert.</p>
            </div>
          )}

          {/* Budget tracker summary */}
          <BudgetTracker
            budget={gesamtbudget}
            booked={totalKategorienBudget}
            label="Budgetübersicht"
          />

          {/* Over budget warning */}
          {budgetUeberschritten && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-4">
              <IconAlertTriangle
                size={18}
                stroke={2}
                className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Budget überschritten
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                  Die Summe der Kategorienbudgets (
                  {totalKategorienBudget.toLocaleString('de-DE')} {waehrungLabel}) überschreitet
                  das Gesamtbudget der Reise (
                  {gesamtbudget.toLocaleString('de-DE')} {waehrungLabel}).
                </p>
              </div>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(2)}
              className="flex-1"
            >
              Zurück
            </Button>
            <Button asChild className="flex-1">
              <a href="#/">
                <IconCheck size={16} className="mr-2" stroke={2} />
                Fertig
              </a>
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
