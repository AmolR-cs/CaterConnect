import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../../components/ui/Button';
import { ApiError } from '../../lib/api';
import { stripDemo } from '../../lib/format';
import { addNegotiationNote, type NegotiationNoteDto } from '../../lib/workflow';

const QUICK_STARTERS = [
  'Confirm date availability',
  'Suggest menu tasting',
  'Request venue details',
  'Discuss dietary requirements',
  'Ask about service timeline',
];

interface NegotiationThreadProps {
  enquiryId: number;
  notes: NegotiationNoteDto[];
  currentUserId: number;
  isOpen: boolean;
  onNoteAdded: (note: NegotiationNoteDto) => void;
}

function formatNoteDate(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function NegotiationThread({
  enquiryId,
  notes,
  currentUserId,
  isOpen,
  onNoteAdded,
}: NegotiationThreadProps) {
  const [body, setBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const created = await addNegotiationNote(enquiryId, { body: body.trim() });
      onNoteAdded(created);
      setBody('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to send note. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="notes-heading"
      className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-card sm:p-8"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 id="notes-heading" className="font-display text-xl font-semibold text-ink flex items-center gap-2">
            <MessageSquare size={20} className="text-primary" />
            Negotiation & Notes
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Direct, private communication between you and the other party.
          </p>
        </div>
        <span className="text-xs font-medium text-ink-muted bg-[var(--color-surface)] px-2.5 py-1 rounded-full border border-line">
          {notes.length} {notes.length === 1 ? 'message' : 'messages'}
        </span>
      </div>

      <div className="space-y-4 mb-6 max-h-[420px] overflow-y-auto pr-1">
        {notes.length === 0 ? (
          <div className="py-8 text-center rounded-[var(--radius-sm)] border border-dashed border-line bg-[var(--color-surface)]">
            <MessageSquare size={28} className="mx-auto text-ink-muted/40 mb-2" />
            <p className="text-sm font-medium text-ink">No notes exchanged yet</p>
            <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
              Ask about menu modifications, schedule details, or dietary options.
            </p>
          </div>
        ) : (
          notes.map((note) => {
            const isMe = note.authorId === currentUserId;
            return (
              <div
                key={note.id}
                className={`flex gap-3 p-4 rounded-[var(--radius-sm)] border transition-colors ${
                  isMe
                    ? 'border-primary/30 bg-[var(--color-surface)] ml-4 sm:ml-8'
                    : 'border-line bg-[var(--color-surface-hover)] mr-4 sm:mr-8'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isMe
                      ? 'bg-primary text-canvas'
                      : 'bg-primary/20 text-primary border border-primary/30'
                  }`}
                  aria-hidden
                >
                  {stripDemo(note.authorName).slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-xs font-semibold text-ink">
                      {stripDemo(note.authorName)} {isMe && <span className="text-primary font-normal">(You)</span>}
                    </span>
                    <time className="text-[11px] text-ink-muted" dateTime={note.createdAt}>
                      {formatNoteDate(note.createdAt)}
                    </time>
                  </div>
                  <p className="mt-1.5 text-sm text-ink whitespace-pre-line leading-relaxed">
                    {note.body}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {isOpen ? (
        <form onSubmit={handleSubmit} className="border-t border-line/60 pt-4 space-y-3">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-[var(--radius-sm)] p-2.5 text-xs"
              style={{
                backgroundColor: 'var(--color-danger-50)',
                color: 'var(--color-danger)',
                border: '1px solid rgba(224, 82, 82, 0.3)',
              }}
            >
              {errorMessage}
            </div>
          )}

          {/* Quick conversation starters */}
          {notes.length === 0 && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setBody(starter)}
                  className="rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors"
                  style={{
                    backgroundColor: 'rgba(214,173,101,0.08)',
                    color: 'var(--color-primary)',
                    borderColor: 'rgba(214,173,101,0.25)',
                  }}
                >
                  {starter}
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="note-input" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Add Note
              </label>
              <span className="text-xs text-ink-muted">{body.length}/2000</span>
            </div>
            <textarea
              id="note-input"
              rows={3}
              maxLength={2000}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your message, query, or note here…"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting || !body.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  Sending…
                </>
              ) : (
                <>
                  <Send size={14} />
                  Post Note
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <p className="border-t border-line/60 pt-4 text-xs text-center text-ink-muted">
          This enquiry is closed. New notes can no longer be posted.
        </p>
      )}
    </section>
  );
}
