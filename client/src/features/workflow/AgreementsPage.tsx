import { FileCheck, Info, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../lib/api';
import { fetchAgreements, type AgreementDto } from '../../lib/workflow';
import { CancelAgreementModal } from './CancelAgreementModal';

type AgreementFilter = 'all' | 'active' | 'cancelled';

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function AgreementsPage() {
  const [agreements, setAgreements] = useState<AgreementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedForCancel, setSelectedForCancel] = useState<number | null>(null);
  const [agreementFilter, setAgreementFilter] = useState<AgreementFilter>('all');
  const [reloadKey, setReloadKey] = useState(0);

  const filteredAgreements = useMemo(() => {
    if (agreementFilter === 'active') {
      return agreements.filter((a) => a.status === 'ACCEPTED');
    }
    if (agreementFilter === 'cancelled') {
      return agreements.filter((a) => a.status === 'CANCELLED');
    }
    return agreements;
  }, [agreements, agreementFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchAgreements(controller.signal)
      .then((data) => {
        setAgreements(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Failed to load agreements.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadKey]);

  return (
    <div className="container-app py-10 sm:py-12">
      <header className="max-w-2xl">
        <p className="eyebrow">Agreements & Commitments</p>
        <h1 className="heading-display mt-2 text-3xl sm:text-4xl">
          Confirmed Agreements
        </h1>
        <p className="mt-2 text-ink-muted">
          Track agreed catering arrangements created when quotation terms are formally accepted.
        </p>
      </header>

      <div className="mt-6 rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface)] p-4 text-xs text-ink-muted flex items-center gap-2.5">
        <Info size={16} className="text-primary shrink-0" />
        <span>
          CaterConnect agreements record application-level commitment to quoted terms. They do not constitute formal legal contracts.
        </span>
      </div>

      {/* Filter Tabs */}
      {agreements.length > 0 && (() => {
        const activeCount = agreements.filter((a) => a.status === 'ACCEPTED').length;
        const cancelledCount = agreements.filter((a) => a.status === 'CANCELLED').length;
        return (
          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Agreement status filter">
            {([
              { key: 'all' as const, label: `All (${agreements.length})` },
              { key: 'active' as const, label: `Active (${activeCount})` },
              { key: 'cancelled' as const, label: `Cancelled (${cancelledCount})` },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={agreementFilter === key}
                onClick={() => setAgreementFilter(key)}
                className="min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-all"
                style={
                  agreementFilter === key
                    ? { backgroundColor: 'var(--color-primary)', color: 'var(--color-canvas)' }
                    : { backgroundColor: 'var(--color-surface-hover)', color: 'var(--color-ink-muted)' }
                }
              >
                {label}
              </button>
            ))}
          </div>
        );
      })()}

      <div className="mt-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-ink-muted">
            <Loader2 className="animate-spin text-primary" size={28} />
            <p className="text-sm">Loading agreements…</p>
          </div>
        ) : error ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-8 text-center shadow-card">
            <p className="text-sm text-danger">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 rounded-[var(--radius-sm)] bg-primary px-4 py-2 text-xs font-semibold text-canvas"
            >
              Retry
            </button>
          </div>
        ) : agreements.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-12 text-center shadow-card">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full mb-4"
              style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
            >
              <FileCheck size={28} strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">
              No Agreements Yet
            </h2>
            <p className="mt-2 text-sm text-ink-muted max-w-md mx-auto">
              When a customer formally accepts a caterer's quotation, an agreement record is generated here.
            </p>
            <div className="mt-6">
              <Link
                to="/enquiries"
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-5 text-sm font-semibold text-canvas hover:bg-primary-hover shadow-soft transition-all"
              >
                View Active Enquiries
              </Link>
            </div>
          </div>
        ) : filteredAgreements.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-10 text-center shadow-card">
            <h2 className="font-display text-lg font-semibold text-ink">
              No {agreementFilter} agreements
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Try switching tabs to view other agreement statuses.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAgreements.map((agreement) => (
              <article
                key={agreement.id}
                className={`rounded-[var(--radius-md)] border p-5 shadow-card transition-shadow ${
                  agreement.status === 'ACCEPTED'
                    ? 'border-primary/30 bg-[var(--color-surface-raised)]'
                    : 'border-line bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Agreement #{agreement.id}
                      </span>
                      <StatusBadge status={agreement.status} />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-2xl font-bold text-primary">
                        ₹{agreement.finalPrice.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-ink-muted">final agreed price</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                      <span>Created: {formatDisplayDate(agreement.createdAt)}</span>
                      <span>•</span>
                      <Link
                        to={`/enquiries/${agreement.enquiryId}`}
                        className="text-primary font-semibold hover:underline"
                      >
                        View Linked Enquiry #{agreement.enquiryId} &rarr;
                      </Link>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Link
                      to={`/enquiries/${agreement.enquiryId}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface-hover)] px-4 text-xs font-semibold text-ink hover:border-primary/50 transition-colors"
                    >
                      Enquiry Details
                    </Link>
                    {agreement.status === 'ACCEPTED' && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setSelectedForCancel(agreement.id)}
                      >
                        Cancel Agreement
                      </Button>
                    )}
                  </div>
                </div>

                {agreement.status === 'CANCELLED' && agreement.cancelReason && (
                  <div
                    className="mt-4 pt-3 border-t border-line/60 text-xs p-2.5 rounded-[var(--radius-sm)]"
                    style={{
                      backgroundColor: 'var(--color-danger-50)',
                      color: 'var(--color-danger)',
                      border: '1px solid rgba(224, 82, 82, 0.3)',
                    }}
                  >
                    <strong>Cancellation Reason:</strong> {agreement.cancelReason}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedForCancel !== null && (
        <CancelAgreementModal
          agreementId={selectedForCancel}
          onClose={() => setSelectedForCancel(null)}
          onSuccess={() => {
            setSelectedForCancel(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
