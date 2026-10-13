import {
  Calendar,
  ChevronRight,
  FileCheck,
  FolderPlus,
  Inbox,
  Loader2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { StatusBadge } from '../../components/ui/StatusBadge';
import { fetchEvents, type EventDto } from '../../lib/events';
import {
  fetchAgreements,
  fetchEnquiries,
  type AgreementDto,
  type EnquiryListItem,
} from '../../lib/workflow';
import { useAuth } from '../../lib/auth';
import { stripDemo } from '../../lib/format';

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function CustomerDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventDto[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryListItem[]>([]);
  const [agreements, setAgreements] = useState<AgreementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      fetchEvents(controller.signal),
      fetchEnquiries(controller.signal),
      fetchAgreements(controller.signal),
    ])
      .then(([eventsData, enquiriesData, agreementsData]) => {
        setEvents(eventsData);
        setEnquiries(enquiriesData);
        setAgreements(agreementsData);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadKey]);

  if (loading) {
    return (
      <div style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="container-app py-16 text-center">
          <Loader2 className="mx-auto animate-spin text-primary" size={36} />
          <p className="mt-3 text-sm text-ink-muted">Loading your event dashboard…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="container-app py-16 text-center max-w-lg">
          <div className="rounded-[var(--radius-lg)] border border-line p-8 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <p className="text-sm text-danger">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 rounded-[var(--radius-sm)] bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Retry Loading
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeEvents = events.filter((e) => e.status === 'ACTIVE');
  const draftEvents = events.filter((e) => e.status === 'DRAFT');
  const openEnquiries = enquiries.filter((e) => ['SENT', 'VIEWED', 'QUOTED'].includes(e.status));
  const acceptedAgreements = agreements.filter((a) => a.status === 'ACCEPTED');

  const recentEvents = events.slice(0, 3);
  const recentEnquiries = enquiries.slice(0, 4);

  return (
    <div style={{ backgroundColor: 'var(--color-bg)' }}>
      <div className="container-app py-10 sm:py-12 space-y-10">
        {/* Welcome Banner */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="eyebrow">Customer Overview</p>
            <h1 className="heading-display mt-1 text-3xl sm:text-4xl">
              Welcome, {user?.fullName ? stripDemo(user.fullName) : 'Guest'}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Track your catering plans, active recommendations, quotations, and confirmed agreements.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/events/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-4 text-sm font-semibold shadow-soft"
              style={{ backgroundColor: 'var(--color-primary)', color: '#0C0D0F' }}
            >
              <FolderPlus size={16} />
              Plan New Event
            </Link>
            <Link
              to="/discover"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-line px-4 text-sm font-semibold text-ink transition-colors"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-bg)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)')}
            >
              <Sparkles size={16} style={{ color: 'var(--color-accent)' }} />
              Discover Caterers
            </Link>
          </div>
        </header>

        {/* Metrics Row */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Events */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Events</span>
              <Calendar size={18} style={{ color: 'var(--color-primary)' }} />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-ink">
              {events.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {activeEvents.length} submitted • {draftEvents.length} drafts
            </p>
          </div>

          {/* Open Enquiries */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Open Enquiries</span>
              <Inbox size={18} style={{ color: 'var(--color-primary)' }} />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-ink">
              {openEnquiries.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {enquiries.length} total enquiries sent
            </p>
          </div>

          {/* Confirmed Agreements */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Confirmed Agreements</span>
              <FileCheck size={18} className="text-secondary-600" />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-secondary-600">
              {acceptedAgreements.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {agreements.length} total arrangement records
            </p>
          </div>

          {/* Quick Actions */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Quick Actions</span>
              <Sparkles size={18} style={{ color: 'var(--color-accent)' }} />
            </div>
            <div className="mt-3 flex flex-col gap-1.5 text-xs font-medium">
              <Link to="/enquiries" style={{ color: 'var(--color-primary)' }} className="hover:underline">
                View all enquiries ({enquiries.length}) &rarr;
              </Link>
              <Link to="/agreements" style={{ color: 'var(--color-primary)' }} className="hover:underline">
                View confirmed agreements ({agreements.length}) &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* Main Content Split: Recent Events & Recent Enquiries */}
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Recent Events */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">
                Recent Events
              </h2>
              <Link
                to="/events"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--color-primary)' }}
              >
                All Events ({events.length}) &rarr;
              </Link>
            </div>

            {events.length === 0 ? (
              <div
                className="rounded-[var(--radius-lg)] border border-line p-8 text-center"
                style={{ backgroundColor: 'var(--color-surface-raised)' }}
              >
                <Calendar size={32} className="mx-auto text-ink-muted/50 mb-2" />
                <p className="text-sm font-medium text-ink">No events created yet</p>
                <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                  Tell us your event requirements, guest count, and cuisine to receive recommendations.
                </p>
                <Link
                  to="/events/new"
                  className="mt-4 inline-flex min-h-9 items-center rounded-[var(--radius-sm)] px-4 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--color-primary)', color: '#0C0D0F' }}
                >
                  Plan First Event
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentEvents.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[var(--radius-md)] border border-line p-4 shadow-card flex items-center justify-between gap-3 transition-colors"
                    style={{ backgroundColor: 'var(--color-surface-raised)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink truncate">
                          {event.eventType ?? 'Untitled Event'}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            event.status === 'ACTIVE'
                              ? 'bg-primary-50 text-primary'
                              : event.status === 'DRAFT'
                              ? 'bg-accent-50 text-accent-600'
                              : 'bg-canvas text-ink-muted'
                          }`}
                        >
                          {event.status === 'ACTIVE' ? 'Submitted' : event.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
                        {event.eventDate && <span>{formatDisplayDate(event.eventDate)}</span>}
                        {event.city && <span>• {event.city}</span>}
                        {event.guestCount && (
                          <span className="flex items-center gap-1">
                            • <Users size={12} /> {event.guestCount} guests
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {event.status === 'ACTIVE' ? (
                        <Link
                          to={`/events/${event.id}/results`}
                          className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] px-3 text-xs font-semibold"
                          style={{
                            backgroundColor: 'rgba(214,173,101,0.12)',
                            color: 'var(--color-primary)',
                          }}
                        >
                          Recommendations
                        </Link>
                      ) : (
                        <Link
                          to={`/events/${event.id}/edit`}
                          className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] border border-line px-3 text-xs font-semibold text-ink transition-colors"
                          style={{ backgroundColor: 'var(--color-bg)' }}
                        >
                          Resume Draft
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Enquiries & Quotations */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">
                Recent Enquiries &amp; Quotes
              </h2>
              <Link
                to="/enquiries"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--color-primary)' }}
              >
                All Enquiries ({enquiries.length}) &rarr;
              </Link>
            </div>

            {enquiries.length === 0 ? (
              <div
                className="rounded-[var(--radius-lg)] border border-line p-8 text-center"
                style={{ backgroundColor: 'var(--color-surface-raised)' }}
              >
                <Inbox size={32} className="mx-auto text-ink-muted/50 mb-2" />
                <p className="text-sm font-medium text-ink">No enquiries sent yet</p>
                <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                  Once you select caterers from recommendations or discovery, track all negotiations here.
                </p>
                <Link
                  to="/discover"
                  className="mt-4 inline-flex min-h-9 items-center rounded-[var(--radius-sm)] border border-line px-4 text-xs font-semibold text-ink transition-colors"
                  style={{ backgroundColor: 'var(--color-bg)' }}
                >
                  Browse Caterers
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentEnquiries.map((enquiry) => (
                  <Link
                    key={enquiry.id}
                    to={`/enquiries/${enquiry.id}`}
                    className="block rounded-[var(--radius-md)] border border-line p-4 shadow-card transition-colors"
                    style={{ backgroundColor: 'var(--color-surface-raised)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-ink truncate">
                        {stripDemo(enquiry.catererBusinessName)}
                      </span>
                      <StatusBadge status={enquiry.status} />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-xs text-ink-muted">
                      <span>
                        {enquiry.event.eventType} • {enquiry.event.city} ({enquiry.event.guestCount} guests)
                      </span>
                      <span className="font-medium flex items-center gap-0.5" style={{ color: 'var(--color-primary)' }}>
                        View details <ChevronRight size={13} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Confirmed Agreements Strip */}
        {agreements.length > 0 && (
          <section
            className="rounded-[var(--radius-lg)] border p-6 shadow-soft"
            style={{
              borderColor: 'rgba(var(--color-secondary-rgb, 59,130,246), 0.2)',
              backgroundColor: 'rgba(var(--color-secondary-rgb, 59,130,246), 0.06)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <FileCheck size={18} className="text-secondary-600" />
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Confirmed Catering Agreements
                  </h2>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  You have {acceptedAgreements.length} active confirmed agreement(s) recorded on the platform.
                </p>
              </div>
              <Link
                to="/agreements"
                className="inline-flex min-h-9 items-center justify-center rounded-[var(--radius-sm)] px-4 text-xs font-semibold text-white hover:opacity-90"
                style={{ backgroundColor: 'var(--color-secondary-600, #2563eb)' }}
              >
                View Confirmed Agreements
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
