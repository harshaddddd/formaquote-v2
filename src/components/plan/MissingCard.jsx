// src/components/plan/MissingCard.jsx — What's missing (English/Hinglish WhatsApp questions) & Commonly forgotten items (§11.6).
import React, { useMemo, useState } from 'react';
import { Copy, Plus, HelpCircle } from 'lucide-react';
import { buildMissingQuestions, COMMONLY_FORGOTTEN_ITEMS } from '../../core/aiValidate.js';
import { Segmented } from '../../ui/Segmented.jsx';
import { Button } from '../../ui/Button.jsx';
import { Badge } from '../../ui/Badge.jsx';
import { toast } from '../../store/toastStore.js';

export function MissingCard({ verifiedRooms = [], brief = {}, handwrittenNotes = [], onAddForgottenItem }) {
  const [lang, setLang] = useState('en');

  const { questions, whatsappText } = useMemo(
    () => buildMissingQuestions(verifiedRooms, brief, handwrittenNotes, lang),
    [verifiedRooms, brief, handwrittenNotes, lang]
  );

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      toast.success('Client questions copied for WhatsApp');
    } catch {
      toast.info('Copy failed — select and copy the text manually.');
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* What's missing */}
      <div className="bg-surface border border-border rounded-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-brand" />
            <h3 className="text-[15px] font-semibold text-ink">
              What&apos;s missing ({questions.length} question{questions.length === 1 ? '' : 's'} for the client)
            </h3>
          </div>
          <Segmented
            size="sm"
            ariaLabel="Language"
            value={lang}
            onChange={setLang}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'Hinglish' },
            ]}
          />
        </div>

        {questions.length === 0 ? (
          <p className="text-[13px] text-success font-medium">
            All key brief and measurement details are confirmed!
          </p>
        ) : (
          <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-ink">
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        )}

        <Button variant="secondary" onClick={handleCopyWhatsApp}>
          <Copy className="w-4 h-4" /> Copy WhatsApp message to client
        </Button>
      </div>

      {/* Commonly forgotten checklist */}
      <div className="bg-surface border border-border rounded-card p-5 space-y-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">Commonly forgotten items</h3>
          <p className="text-[12px] text-muted">
            One click adds any item directly to the matching room in your Quote.
          </p>
        </div>

        <div className="divide-y divide-border">
          {COMMONLY_FORGOTTEN_ITEMS.map((item) => (
            <div key={item.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
              <div className="min-w-0">
                <div className="font-medium text-ink truncate">{item.title}</div>
                <Badge variant="neutral" className="mt-0.5">{item.targetRoom}</Badge>
              </div>
              <Button size="sm" variant="secondary" onClick={() => onAddForgottenItem(item)}>
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default MissingCard;
