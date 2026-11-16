import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck,
  Inbox,
  Loader2,
  ShieldAlert,
  TrendingUp,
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
import { parseDateOnly } from '@caterconnect/shared';

type EnquiryFilterTab = 'ALL' | 'NEW' | 'IN_PROGRESS' | 'QUOTED';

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

/** Status explanation subtitles for caterer context */
function enquiryStatusSubtitle(status: string): string {
  switch (status) {
    case 'SENT': return 'New — needs your review';
    case 'VIEWED': return 'Viewed — prepare a quotation';
    case 'QUOTED': return 'Quoted — awaiting customer response';
    case 'ACCEPTED': return 'Customer accepted your offer';
    case 'DECLINED': return 'Enquiry was declined';
    case 'WITHDRAWN': return 'Customer withdrew this enquiry';
    case 'CLOSED': return 'Enquiry closed';
    default: return '';
  }
}

/** Quick action label based on enquiry status */
function enquiryQuickAction(status: string): { label: string; icon: string } | null {
  switch (status) {
    case 'SENT':
    case 'VIEWED':
      return { label: 'Prepare Quote', icon: '→' };
    case 'QUOTED':
      return { label: 'View Quotation', icon: '→' };
    case 'ACCEPTED':
      return { label: 'View Agreement', icon: '✓' };
    default:
      return null;
  }
}

export function CatererDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<OwnCatererProfile | null>(null);
  const [enquiries, setEnquiries] = useState<EnquiryListItem[]>([]);
  const [agreements, setAgreements] = useState<AgreementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enquiryTab, setEnquiryTab] = useState<EnquiryFilterTab>('ALL');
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

  // Pipeline value: sum of active enquiry budgets + accepted agreement totals
  const activeEnquiryBudgets = enquiries
    .filter((e) => ['SENT', 'VIEWED', 'QUOTED'].includes(e.status))
    .reduce((sum, e) => sum + (e.event.maxBudget || 0), 0);
  const acceptedTotal = acceptedAgreements.reduce((sum, a) => sum + a.finalPrice, 0);
  const pipelineValue = activeEnquiryBudgets + acceptedTotal;

  // Filter enquiries by tab
  const filteredEnquiries = enquiries.filter((e) => {
    switch (enquiryTab) {
      case 'NEW': return e.status === 'SENT';
      case 'IN_PROGRESS': return ['VIEWED', 'QUOTED'].includes(e.status);
      case 'QUOTED': return e.status === 'QUOTED';
      default: return true;
    }
  });
  const displayEnquiries = filteredEnquiries.slice(0, 8);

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
            className="rounded-[var(--radius-md)] border p-4 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              borderColor: 'rgba(220,38,38,0.35)',
              backgroundColor: 'rgba(220,38,38,0.08)',
            }}
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="text-danger shrink-0 mt-0.5" size={20} />
              <div>
                <strong className="font-semibold text-danger block">
                  Profile Suspended / Changes Required
                </strong>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {profile.moderationReason
                    ? `Moderator reason: "${profile.moderationReason}".`
                    : 'Your business profile has been temporarily suspended from public discovery by an administrator.'}
                  {' '}Update your profile settings and resubmit for approval.
                </p>
              </div>
            </div>
            <Link
              to="/caterer/profile"
              className="inline-flex min-h-9 items-center rounded-[var(--radius-sm)] bg-danger px-3.5 text-xs font-semibold text-white hover:bg-danger/90 shrink-0"
            >
              Update Profile &rarr;
            </Link>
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
              to="/caterer/profile"
              className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-primary/40 px-4 text-sm font-semibold transition-colors shadow-soft"
              style={{ backgroundColor: 'rgba(214,173,101,0.12)', color: 'var(--color-primary)' }}
            >
              <Edit3 size={16} />
              Edit Profile
            </Link>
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
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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

          {/* Pipeline Value */}
          <div
            className="rounded-[var(--radius-md)] border border-line p-5 shadow-card"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-semibold uppercase tracking-wider">Pipeline Value</span>
              <TrendingUp size={18} style={{ color: 'var(--color-primary)' }} />
            </div>
            <div className="mt-2 text-2xl font-bold font-display text-primary">
              ₹{pipelineValue.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Active enquiry budgets + confirmed
            </p>
          </div>
        </section>

        {/* Main Grid: Enquiries & Profile + Strength */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Enquiries Column (2/3 width) */}
          <section className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">
                Customer Enquiries
              </h2>
              <Link
                to="/enquiries"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--color-primary)' }}
              >
                View All ({enquiries.length}) &rarr;
              </Link>
            </div>

            {/* Enquiry Filter Tabs */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dashboard enquiry filter">
              {([
                { key: 'ALL' as const, label: `All (${enquiries.length})` },
                { key: 'NEW' as const, label: `New (${newEnquiries.length})` },
                { key: 'IN_PROGRESS' as const, label: `In Discussion (${inProgressEnquiries.length})` },
                { key: 'QUOTED' as const, label: `Quoted (${enquiries.filter((e) => e.status === 'QUOTED').length})` },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={enquiryTab === key}
                  onClick={() => setEnquiryTab(key)}
                  className="min-h-8 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-all"
                  style={
                    enquiryTab === key
                      ? { backgroundColor: 'var(--color-primary)', color: 'var(--color-canvas)' }
                      : { backgroundColor: 'var(--color-surface-hover)', color: 'var(--color-ink-muted)' }
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredEnquiries.length === 0 ? (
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
                <p className="text-base font-semibold text-ink">
                  {enquiryTab === 'ALL' ? 'No enquiries yet' : `No ${enquiryTab.toLowerCase().replace('_', ' ')} enquiries`}
                </p>
                <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                  When customers match your catering criteria (service city, cuisine, guest capacity), their enquiries will arrive here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayEnquiries.map((enquiry) => {
                  const countdown = getDaysUntil(enquiry.event.eventDate);
                  const perPlate = enquiry.event.guestCount > 0
                    ? Math.round(enquiry.event.maxBudget / enquiry.event.guestCount)
                    : null;
                  const action = enquiryQuickAction(enquiry.status);
                  const subtitle = enquiryStatusSubtitle(enquiry.status);

                  return (
                    <Link
                      key={enquiry.id}
                      to={`/enquiries/${enquiry.id}`}
                      className="block rounded-[var(--radius-md)] border border-line p-4 shadow-card transition-colors hover:border-primary/40"
                      style={{ backgroundColor: 'var(--color-surface-raised)' }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-ink">
                              {stripDemo(enquiry.customerName)}
                            </span>
                            <span className="text-xs text-ink-muted">
                              • {enquiry.event.eventType}
                            </span>
                            {/* Event countdown badge */}
                            {countdown && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold"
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
                                <Clock size={10} />
                                {countdown}
                              </span>
                            )}
                          </div>
                          {/* Status badge + subtitle */}
                          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                            <StatusBadge status={enquiry.status} />
                            {subtitle && (
                              <span className="text-[11px] text-ink-muted">{subtitle}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Event details + budget row */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span>
                          {formatDisplayDate(enquiry.event.eventDate)} • {enquiry.event.guestCount} guests • {enquiry.event.cuisine}
                        </span>
                        <span className="font-semibold" style={{ color: 'var(--color-primary)' }}>
                          ₹{enquiry.event.maxBudget.toLocaleString('en-IN')}
                          {perPlate !== null && (
                            <span className="font-normal text-ink-muted ml-1">
                              (~₹{perPlate.toLocaleString('en-IN')}/plate)
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Quick action */}
                      {action && (
                        <div className="mt-2 flex justify-end">
                          <span
                            className="inline-flex items-center gap-0.5 text-xs font-semibold"
                            style={{ color: 'var(--color-primary)' }}
                          >
                            {action.label} {action.icon}
                          </span>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Sidebar: Profile Summary + Profile Strength */}
          <section className="space-y-4">
            {/* Profile Strength Card */}
            <div
              className="rounded-[var(--radius-lg)] border border-line p-6 shadow-card space-y-4"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Profile Strength
                </h2>
                <span
                  className="text-xs font-bold"
                  style={{
                    color: profile.profileCompletion >= 80
                      ? 'var(--color-success)'
                      : profile.profileCompletion >= 50
                        ? 'var(--color-accent)'
                        : 'var(--color-danger)',
                  }}
                >
                  {profile.profileCompletion}%
                </span>
              </div>

              {/* Progress bar */}
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-surface-hover)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${profile.profileCompletion}%`,
                    backgroundColor: profile.profileCompletion >= 80
                      ? 'var(--color-success)'
                      : profile.profileCompletion >= 50
                        ? 'var(--color-accent)'
                        : 'var(--color-danger)',
                  }}
                />
              </div>

              {/* Checklist items */}
              <ul className="space-y-2 text-xs">
                {[
                  { label: 'Business tagline', done: Boolean(profile.tagline) },
                  { label: 'Introduction text', done: Boolean(profile.intro) },
                  { label: 'Business image', done: Boolean(profile.imagePath) },
                  { label: 'Price range set', done: Boolean(profile.priceMinPp != null && profile.priceMaxPp != null) },
                  { label: 'Sample menu packages', done: Boolean(profile.packages && profile.packages.length > 0) },
                  { label: 'Service areas (≥2)', done: Boolean(profile.serviceAreas && profile.serviceAreas.length >= 2) },
                  { label: 'Advance notice defined', done: Boolean(profile.advanceNoticeDays != null) },
                ].map((item) => (
                  <li
                    key={item.label}
                    className={`flex items-center gap-2 ${item.done ? 'text-secondary-600' : 'text-ink-muted'}`}
                  >
                    <CheckCircle2
                      size={14}
                      className={item.done ? 'text-secondary-600' : 'text-ink-muted/40'}
                    />
                    <span className={item.done ? 'line-through opacity-60' : ''}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to="/caterer/profile"
                className="block text-center rounded-[var(--radius-sm)] border border-primary/30 py-2 text-xs font-semibold transition-colors hover:bg-primary/20"
                style={{ color: 'var(--color-primary)', backgroundColor: 'rgba(214,173,101,0.08)' }}
              >
                {profile.profileCompletion < 100 ? 'Complete Your Profile →' : 'Edit Business Profile →'}
              </Link>
            </div>

            {/* Business Profile Summary */}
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
                  {profile.capacityMin != null && profile.capacityMax != null ? (
                    `${profile.capacityMin} – ${profile.capacityMax} guests`
                  ) : (
                    <span className="text-danger font-medium">Capacity not configured</span>
                  )}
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
