import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck,
  Inbox,
  Loader2,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { StatusBadge } from '../../components/ui/StatusBadge';
import { fetchOwnCatererProfile, type OwnCatererProfile } from '../../lib/caterers';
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

export function CatererDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<OwnCatererProfile | null>(null);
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
      fetchOwnCatererProfile(controller.signal),
      fetchEnquiries(controller.signal),
      fetchAgreements(controller.signal),
    ])
      .then(([profileData, enquiriesData, agreementsData]) => {
        setProfile(profileData);
        setEnquiries(enquiriesData);
        setAgreements(agreementsData);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load caterer dashboard.');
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
          <p className="mt-3 text-sm text-ink-muted">Loading your catering workspace…</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="container-app py-16 text-center max-w-lg">
          <div
            className="rounded-[var(--radius-lg)] border border-line p-8 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <p className="text-sm text-danger">{error ?? 'Unable to load profile data.'}</p>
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

  const newEnquiries = enquiries.filter((e) => e.status === 'SENT');
  const inProgressEnquiries = enquiries.filter((e) => ['VIEWED', 'QUOTED'].includes(e.status));
  const acceptedAgreements = agreements.filter((a) => a.status === 'ACCEPTED');
  const recentEnquiries = enquiries.slice(0, 5);

  return (
    <div style={{ backgroundColor: 'var(--color-bg)' }}>
      <div className="container-app py-10 sm:py-12 space-y-8">
        {/* Moderation Status Banner — PENDING_REVIEW (dark warning) */}
        {profile.moderationStatus === 'PENDING_REVIEW' && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border p-4 text-sm flex items-start gap-3"
            style={{
              borderColor: 'rgba(202,138,4,0.35)',
              backgroundColor: 'rgba(202,138,4,0.08)',
            }}
          >
            <AlertTriangle className="text-accent-600 shrink-0 mt-0.5" size={20} />
            <div>
              <strong className="font-semibold text-accent-600 block">
                Profile Under Review (Pending Moderation)
              </strong>
              <p className="mt-0.5 text-xs text-ink-muted">
                Your business profile is currently being reviewed by our platform administrators. Once approved, your listings and catering menus will appear in public customer search and recommendations.
              </p>
            </div>
          </div>
        )}

        {/* Moderation Status Banner — SUSPENDED (dark danger) */}
        {profile.moderationStatus === 'SUSPENDED' && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border p-4 text-sm flex items-start gap-3"
            style={{
              borderColor: 'rgba(220,38,38,0.35)',
              backgroundColor: 'rgba(220,38,38,0.08)',
            }}
          >
            <ShieldAlert className="text-danger shrink-0 mt-0.5" size={20} />
            <div>
              <strong className="font-semibold text-danger block">
                Profile Suspended
              </strong>
              <p className="mt-0.5 text-xs text-ink-muted">
                Your business profile has been temporarily suspended from public discovery by an administrator. Existing enquiries and agreements can still be accessed below.
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="eyebrow">Caterer Workspace</span>
              {profile.moderationStatus === 'APPROVED' && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-secondary-600"
                  style={{ backgroundColor: 'rgba(22,163,74,0.12)' }}
                >
                  <CheckCircle2 size={12} /> Approved
                </span>
              )}
            </div>
            <h1 className="heading-display mt-1 text-3xl sm:text-4xl">
              {stripDemo(profile.businessName)}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {user?.fullName ? stripDemo(user.fullName) : ''} • {profile.baseCity}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/enquiries"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-4 text-sm font-semibold shadow-soft"
              style={{ backgroundColor: 'var(--color-primary)', color: '#0C0D0F' }}
            >
              <Inbox size={16} />
              Incoming Enquiries
            </Link>
            <Link
              to={`/caterers/${profile.id}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-line px-4 text-sm font-semibold text-ink transition-colors"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}
            >
              <Building2 size={16} style={{ color: 'var(--color-primary)' }} />
              View Public Profile
            </Link>
          </div>
        </header>

        {/* Metrics Row */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Enquiries */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Enquiries</span>
              <Inbox size={18} style={{ color: 'var(--color-primary)' }} />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-ink">
              {enquiries.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              All-time incoming customer enquiries
            </p>
          </div>

          {/* New Enquiries */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">New Enquiries</span>
              <Clock size={18} style={{ color: 'var(--color-accent)' }} />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-accent-600">
              {newEnquiries.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Waiting to be reviewed and quoted
            </p>
          </div>

          {/* Active Discussions */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Active Discussions</span>
              <Users size={18} style={{ color: 'var(--color-primary)' }} />
            </div>
            <div className="mt-2 text-3xl font-bold font-display text-primary">
              {inProgressEnquiries.length}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Viewed or actively quoted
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
              Accepted commitments
            </p>
          </div>
        </section>

        {/* Main Grid: Incoming Enquiries & Business Profile Details */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Enquiries Column (2/3 width) */}
          <section className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">
                Recent Customer Enquiries
              </h2>
              <Link
                to="/enquiries"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--color-primary)' }}
              >
                View All ({enquiries.length}) &rarr;
              </Link>
            </div>

            {enquiries.length === 0 ? (
              <div
                className="rounded-[var(--radius-lg)] border border-line p-10 text-center"
                style={{ backgroundColor: 'var(--color-surface-raised)' }}
              >
                <span
                  className="mx-auto flex h-12 w-12 items-center justify-center rounded-full mb-3"
                  style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
                >
                  <Inbox size={24} strokeWidth={1.75} aria-hidden />
                </span>
                <p className="text-base font-semibold text-ink">No enquiries yet</p>
                <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                  When customers match your catering criteria (service city, cuisine, guest capacity), their enquiries will arrive here.
                </p>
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
                      <div className="min-w-0">
                        <span className="font-semibold text-sm text-ink">
                          {stripDemo(enquiry.customerName)}
                        </span>
                        <span className="ml-2 text-xs text-ink-muted">
                          • {enquiry.event.eventType}
                        </span>
                      </div>
                      <StatusBadge status={enquiry.status} />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span>
                        Date: {formatDisplayDate(enquiry.event.eventDate)} • {enquiry.event.guestCount} guests • {enquiry.event.cuisine}
                      </span>
                      <span className="font-medium flex items-center gap-0.5" style={{ color: 'var(--color-primary)' }}>
                        Open Enquiry <ChevronRight size={13} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Business Profile Summary (1/3 width) */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">
              Profile Summary
            </h2>

            <div
              className="rounded-[var(--radius-lg)] border border-line p-6 shadow-card space-y-4 text-sm"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}
            >
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                  Business Details
                </span>
                <p className="font-semibold text-ink mt-1">{stripDemo(profile.businessName)}</p>
                {profile.tagline && (
                  <p className="text-xs text-ink-muted mt-0.5 italic">"{profile.tagline}"</p>
                )}
              </div>

              <div className="border-t border-line/60 pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                  Service City &amp; Coverage
                </span>
                <p className="text-xs text-ink mt-1">
                  Base: <strong className="font-medium">{profile.baseCity}</strong>
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Service Areas: {profile.serviceAreas.join(', ') || 'None listed'}
                </p>
              </div>

              <div className="border-t border-line/60 pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                  Capacity &amp; Pricing
                </span>
                <p className="text-xs text-ink mt-1">
                  {profile.capacityMin} – {profile.capacityMax} guests
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {profile.priceMinPp && profile.priceMaxPp
                    ? `₹${profile.priceMinPp.toLocaleString('en-IN')} – ₹${profile.priceMaxPp.toLocaleString('en-IN')} / plate`
                    : 'Pricing on request'}
                </p>
              </div>

              <div className="border-t border-line/60 pt-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                  Cuisines Offered
                </span>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {profile.cuisines.map((c) => (
                    <span
                      key={c}
                      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: 'rgba(214,173,101,0.12)',
                        color: 'var(--color-primary)',
                      }}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-line/60 pt-4">
                <Link
                  to="/agreements"
                  className="block text-center rounded-[var(--radius-sm)] border border-line py-2 text-xs font-semibold text-ink transition-colors"
                  style={{ backgroundColor: 'var(--color-bg)' }}
                >
                  View Confirmed Agreements ({agreements.length})
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
