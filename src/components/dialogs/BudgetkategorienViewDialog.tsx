import type { Budgetkategorien, Reiseverwaltung } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface BudgetkategorienViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Budgetkategorien | null;
  onEdit: (record: Budgetkategorien) => void;
  reiseverwaltungList: Reiseverwaltung[];
}

export function BudgetkategorienViewDialog({ open, onClose, record, onEdit, reiseverwaltungList }: BudgetkategorienViewDialogProps) {
  function getReiseverwaltungDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return reiseverwaltungList.find(r => r.record_id === id)?.fields.reisename ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Budgetkategorien anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kategorie</Label>
            <Badge variant="secondary">{record.fields.kategoriename?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eigene Kategorie (optional)</Label>
            <p className="text-sm">{record.fields.benutzerdefinierte_kategorie ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geplantes Budget</Label>
            <p className="text-sm">{record.fields.geplantes_budget ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Notizen zur Kategorie</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.kategorie_notizen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Reise</Label>
            <p className="text-sm">{getReiseverwaltungDisplayName(record.fields.reise_ref)}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}