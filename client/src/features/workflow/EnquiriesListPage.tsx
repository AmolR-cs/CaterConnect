import { ChevronRight, Inbox, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { fetchEnquiries, type EnquiryListItem } from '../../lib/workflow';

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

export function EnquiriesListPage() {
  const { user } = useAuth();
  const isCaterer = user?.role === 'CATERER';

  const [enquiries, setEnquiries] = useState<EnquiryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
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
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Failed to load enquiries. Please try again.');
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  const filteredEnquiries = enquiries.filter((item) => {
    if (activeTab === 'open') {
      return ['SENT', 'VIEWED', 'QUOTED'].includes(item.status);
    }
    if (activeTab === 'closed') {
      return ['ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'].includes(item.status);
    }
    return true;
  });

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
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors ${
              activeTab === 'all'
                ? 'bg-primary text-white'
                : 'bg-canvas text-ink-muted hover:text-ink'
            }`}
          >
            All ({enquiries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'open'}
            onClick={() => setActiveTab('open')}
            className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors ${
              activeTab === 'open'
                ? 'bg-primary text-white'
                : 'bg-canvas text-ink-muted hover:text-ink'
            }`}
          >
            Open ({enquiries.filter((e) => ['SENT', 'VIEWED', 'QUOTED'].includes(e.status)).length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'closed'}
            onClick={() => setActiveTab('closed')}
            className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors ${
              activeTab === 'closed'
                ? 'bg-primary text-white'
                : 'bg-canvas text-ink-muted hover:text-ink'
            }`}
          >
            Closed ({enquiries.filter((e) => ['ACCEPTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'].includes(e.status)).length})
          </button>
        </div>

        <Link
          to="/agreements"
          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
        >
          View Confirmed Agreements &rarr;
        </Link>
      </div>

      {/* Content */}
      <div className="mt-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-ink-muted">
            <Loader2 className="animate-spin text-primary" size={28} />
            <p className="text-sm">Loading enquiries…</p>
          </div>
        ) : error ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 rounded-[var(--radius-sm)] bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary mb-4">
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
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  View My Events
                </Link>
                <Link
                  to="/discover"
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-canvas"
                >
                  Discover Caterers
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* Desktop Table (≥ 768px) */}
            <div className="hidden md:block overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="py-3.5 px-6">
                      {isCaterer ? 'Customer' : 'Caterer'}
                    </th>
                    <th scope="col" className="py-3.5 px-4">Event Details</th>
                    <th scope="col" className="py-3.5 px-4">City</th>
                    <th scope="col" className="py-3.5 px-4">Date</th>
                    <th scope="col" className="py-3.5 px-4">Status</th>
                    <th scope="col" className="py-3.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredEnquiries.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-primary-50/20 transition-colors"
                    >
                      <td className="py-4 px-6 font-semibold text-ink">
                        <Link
                          to={`/enquiries/${item.id}`}
                          className="hover:text-primary transition-colors"
                        >
                          {isCaterer ? item.customerName : item.catererBusinessName}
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
                      </td>
                      <td className="py-4 px-4 text-ink-muted">{item.event.city}</td>
                      <td className="py-4 px-4 text-ink-muted">
                        {formatDisplayDate(item.event.eventDate)}
                      </td>
                      <td className="py-4 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-4 px-6 text-right">
                        <Link
                          to={`/enquiries/${item.id}`}
                          className="inline-flex items-center text-xs font-semibold text-primary hover:underline gap-1"
                        >
                          View Details
                          <ChevronRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards (< 768px) */}
            <div className="md:hidden space-y-4">
              {filteredEnquiries.map((item) => (
                <article
                  key={item.id}
                  className="rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-card space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs text-ink-muted">Enquiry #{item.id}</span>
                      <h3 className="font-semibold text-base text-ink mt-0.5">
                        <Link to={`/enquiries/${item.id}`} className="hover:text-primary">
                          {isCaterer ? item.customerName : item.catererBusinessName}
                        </Link>
                      </h3>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="text-xs text-ink-muted space-y-1 bg-canvas/60 p-3 rounded-[var(--radius-sm)] border border-line/60">
                    <p className="font-medium text-ink">
                      {item.event.eventType} — {item.event.guestCount} guests
                    </p>
                    <p>{item.event.city} • {item.event.cuisine} • {formatDisplayDate(item.event.eventDate)}</p>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Link
                      to={`/enquiries/${item.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      View Details &rarr;
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
