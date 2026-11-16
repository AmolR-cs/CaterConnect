import { ChevronRight, Clock, Inbox, Loader2, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { stripDemo } from '../../lib/format';
import { fetchEnquiries, type EnquiryListItem } from '../../lib/workflow';
import { parseDateOnly } from '@caterconnect/shared';

type FilterTab = 'all' | 'open' | 'closed';

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDaysUntil(dateStr: string): string | null {
  const target = parseDateOnly(dateStr);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Past';
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  return `In ${diffDays}d`;
}

/** Status explanation for context-aware subtitles */
function statusExplanation(status: string, isCaterer: boolean): string {
  switch (status) {
    case 'SENT': return isCaterer ? 'New — needs your review' : 'Sent — waiting for caterer';
    case 'VIEWED': return isCaterer ? 'Viewed — prepare a quotation' : 'Caterer has reviewed';
    case 'QUOTED': return isCaterer ? 'Quoted — awaiting response' : 'Quotation received — review it';
    case 'ACCEPTED': return 'Agreement confirmed';
    case 'DECLINED': return isCaterer ? 'You declined this enquiry' : 'Caterer declined';
    case 'WITHDRAWN': return isCaterer ? 'Customer withdrew' : 'You withdrew this enquiry';
    case 'CLOSED': return 'Enquiry closed';
    default: return '';
  }
}

export function EnquiriesListPage() {
  const { user } = useAuth();
  const isCaterer = user?.role === 'CATERER';

  const [enquiries, setEnquiries] = useState<EnquiryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchEnquiries(controller.signal)
      .then((data) => {
        setEnquiries(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Failed to load enquiries. Please try again.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadKey]);

  const filteredEnquiries = useMemo(() => {
    let items = enquiries;

    // Status tab filter
    if (activeTab === 'open') {
      items = items.filter((e) => ['SENT', 'VIEWED', 'QUOTED'].includes(e.status));
    } else if (activeTab === 'closed') {
      items = items.filter((e) => ['ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'].includes(e.status));
    }

    // Search filter
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      items = items.filter((e) => {
        const name = isCaterer ? e.customerName : e.catererBusinessName;
        return (
          name.toLowerCase().includes(q) ||
          e.event.city.toLowerCase().includes(q) ||
          e.event.eventType.toLowerCase().includes(q) ||
          e.event.cuisine.toLowerCase().includes(q)
        );
      });
    }

    return items;
  }, [enquiries, activeTab, searchQuery, isCaterer]);

  return (
    <div className="container-app py-10 sm:py-12">
      <header className="max-w-2xl">
        <p className="eyebrow">{isCaterer ? 'Caterer Workspace' : 'Customer Workspace'}</p>
        <h1 className="heading-display mt-2 text-3xl sm:text-4xl">
          {isCaterer ? 'Incoming Enquiries' : 'Your Enquiries'}
        </h1>
        <p className="mt-2 text-ink-muted">
          {isCaterer
            ? 'Review customer event requirements, track communication, and prepare official quotations.'
            : 'Track status, negotiate menu options, and review quotations from catering businesses.'}
        </p>
      </header>

      {/* Tabs / Filters */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div className="flex gap-2" role="tablist" aria-label="Enquiry status filter">
          {(
            [
              { key: 'all' as const, label: `All (${enquiries.length})` },
              {
                key: 'open' as const,
                label: `Open (${enquiries.filter((e) => ['SENT', 'VIEWED', 'QUOTED'].includes(e.status)).length})`,
              },
              {
                key: 'closed' as const,
                label: `Closed (${enquiries.filter((e) => ['ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'].includes(e.status)).length})`,
              },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className="min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-all"
              style={
                activeTab === key
                  ? {
                      backgroundColor: 'var(--color-primary)',
                      color: 'var(--color-canvas)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface-hover)',
                      color: 'var(--color-ink-muted)',
                    }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <Link
          to="/agreements"
          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
        >
          View Confirmed Agreements &rarr;
        </Link>
      </div>

      {/* Search */}
      <div className="mt-4 relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          placeholder={`Search by ${isCaterer ? 'customer' : 'caterer'}, city, cuisine…`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
          aria-label="Search enquiries"
        />
      </div>

      {/* Content */}
      <div className="mt-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-ink-muted">
            <Loader2 className="animate-spin text-primary" size={28} />
            <p className="text-sm">Loading enquiries…</p>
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
        ) : filteredEnquiries.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-12 text-center shadow-card">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full mb-4"
              style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
            >
              <Inbox size={28} strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">
              {activeTab === 'all'
                ? 'No Enquiries Found'
                : `No ${activeTab} enquiries`}
            </h2>
            <p className="mt-2 text-sm text-ink-muted max-w-md mx-auto">
              {isCaterer
                ? 'When customers match with your business profile, their event enquiries will appear here.'
                : 'Send enquiries directly to caterers from your recommendations or by exploring caterer profiles.'}
            </p>
            {!isCaterer && (
              <div className="mt-6 flex justify-center gap-3">
                <Link
                  to="/events"
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-5 text-sm font-semibold text-canvas hover:bg-primary-hover shadow-soft transition-all"
                >
                  View My Events
                </Link>
                <Link
                  to="/discover"
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface-hover)] px-5 text-sm font-semibold text-ink hover:border-primary/50 transition-colors"
                >
                  Discover Caterers
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* Desktop Table (≥ 768px) */}
            <div className="hidden md:block overflow-hidden rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] shadow-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-[var(--color-surface)] text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="py-3.5 px-6">
                      {isCaterer ? 'Customer' : 'Caterer'}
                    </th>
                    <th scope="col" className="py-3.5 px-4">Event Details</th>
                    <th scope="col" className="py-3.5 px-4">Budget</th>
                    <th scope="col" className="py-3.5 px-4">Date</th>
                    <th scope="col" className="py-3.5 px-4">Status</th>
                    <th scope="col" className="py-3.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredEnquiries.map((item) => {
                    const countdown = getDaysUntil(item.event.eventDate);
                    const perPlate = item.event.guestCount > 0
                      ? Math.round(item.event.maxBudget / item.event.guestCount)
                      : null;
                    const explanation = statusExplanation(item.status, isCaterer);
                    const isUnquoted = isCaterer && ['SENT', 'VIEWED'].includes(item.status);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-primary-50/15 transition-colors"
                      >
                        <td className="py-4 px-6 font-semibold text-ink">
                          <Link
                            to={`/enquiries/${item.id}`}
                            className="hover:text-primary transition-colors"
                          >
                            {isCaterer ? stripDemo(item.customerName) : stripDemo(item.catererBusinessName)}
                          </Link>
                          <span className="block text-xs font-normal text-ink-muted">
                            Enquiry #{item.id}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-ink-muted">
                          <span className="text-ink font-medium">{item.event.eventType}</span>
                          <span className="block text-xs text-ink-muted">
                            {item.event.guestCount} guests • {item.event.cuisine}
                          </span>
                          {/* Countdown badge */}
                          {countdown && (
                            <span
                              className="mt-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: countdown === 'Past'
                                  ? 'rgba(220,38,38,0.12)'
                                  : countdown === 'Today' || countdown === 'Tomorrow'
                                    ? 'rgba(202,138,4,0.15)'
                                    : 'rgba(214,173,101,0.12)',
                                color: countdown === 'Past'
                                  ? 'var(--color-danger)'
                                  : countdown === 'Today' || countdown === 'Tomorrow'
                                    ? 'var(--color-accent)'
                                    : 'var(--color-primary)',
                              }}
                            >
                              <Clock size={9} />
                              {countdown}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-semibold text-xs" style={{ color: 'var(--color-primary)' }}>
                            ₹{item.event.maxBudget.toLocaleString('en-IN')}
                          </span>
                          {perPlate !== null && (
                            <span className="block text-[11px] text-ink-muted">
                              ~₹{perPlate.toLocaleString('en-IN')}/plate
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-ink-muted">
                          {formatDisplayDate(item.event.eventDate)}
                        </td>
                        <td className="py-4 px-4">
                          <StatusBadge status={item.status} />
                          {explanation && (
                            <span className="block mt-1 text-[10px] text-ink-muted">{explanation}</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <Link
                            to={`/enquiries/${item.id}`}
                            className={`inline-flex items-center text-xs font-semibold hover:underline gap-1 ${
                              isUnquoted ? 'text-accent-600' : 'text-primary'
                            }`}
                          >
                            {isUnquoted ? 'Prepare Quotation' : 'View Details'}
                            <ChevronRight size={14} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards (< 768px) */}
            <div className="md:hidden space-y-4">
              {filteredEnquiries.map((item) => {
                const countdown = getDaysUntil(item.event.eventDate);
                const perPlate = item.event.guestCount > 0
                  ? Math.round(item.event.maxBudget / item.event.guestCount)
                  : null;
                const explanation = statusExplanation(item.status, isCaterer);
                const isUnquoted = isCaterer && ['SENT', 'VIEWED'].includes(item.status);

                return (
                  <article
                    key={item.id}
                    className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-5 shadow-card space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs text-ink-muted">Enquiry #{item.id}</span>
                        <h3 className="font-semibold text-base text-ink mt-0.5">
                          <Link to={`/enquiries/${item.id}`} className="hover:text-primary">
                            {isCaterer ? stripDemo(item.customerName) : stripDemo(item.catererBusinessName)}
                          </Link>
                        </h3>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={item.status} />
                        {countdown && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: countdown === 'Past'
                                ? 'rgba(220,38,38,0.12)'
                                : 'rgba(214,173,101,0.12)',
                              color: countdown === 'Past'
                                ? 'var(--color-danger)'
                                : 'var(--color-primary)',
                            }}
                          >
                            <Clock size={9} />
                            {countdown}
                          </span>
                        )}
                      </div>
                    </div>

                    {explanation && (
                      <p className="text-[11px] text-ink-muted -mt-1">{explanation}</p>
                    )}

                    <div className="text-xs text-ink-muted space-y-1 bg-[var(--color-surface)] p-3 rounded-[var(--radius-sm)] border border-line/60">
                      <p className="font-medium text-ink">
                        {item.event.eventType} — {item.event.guestCount} guests
                      </p>
                      <p>{item.event.city} • {item.event.cuisine} • {formatDisplayDate(item.event.eventDate)}</p>
                      <p className="font-semibold" style={{ color: 'var(--color-primary)' }}>
                        ₹{item.event.maxBudget.toLocaleString('en-IN')}
                        {perPlate !== null && (
                          <span className="font-normal text-ink-muted ml-1">
                            (~₹{perPlate.toLocaleString('en-IN')}/plate)
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Link
                        to={`/enquiries/${item.id}`}
                        className={`inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] px-4 text-xs font-semibold shadow-soft transition-all ${
                          isUnquoted
                            ? 'bg-accent-600 text-white hover:bg-accent-700'
                            : 'bg-primary text-canvas hover:bg-primary-hover'
                        }`}
                      >
                        {isUnquoted ? 'Prepare Quotation →' : 'View Details →'}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
