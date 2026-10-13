import {
  AlertTriangle,
  CheckCircle2,
  History,
  Loader2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import type {
  AdminCatererDetail,
  AdminCatererListItem,
  AdminUserItem,
  PlatformStats,
} from '@caterconnect/shared';

import { Button } from '../../components/ui/Button';
import { ApiError } from '../../lib/api';
import {
  approveCaterer,
  fetchAdminCatererDetail,
  fetchAdminCaterers,
  fetchAdminUsers,
  fetchPlatformStats,
  reinstateCaterer,
  suspendCaterer,
  updateUserStatus,
} from '../../lib/admin';
import { useAuth } from '../../lib/auth';
import { stripDemo } from '../../lib/format';

type QueueTab = 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED' | 'ALL';
type ViewSection = 'moderation' | 'users';

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminDashboard() {
  const { user } = useAuth();
  const [section, setSection] = useState<ViewSection>('moderation');
  const [queueTab, setQueueTab] = useState<QueueTab>('PENDING_REVIEW');

  // Stats & Caterers & Users data
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [caterers, setCaterers] = useState<AdminCatererListItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Review & Action Modal State
  const [selectedCatererId, setSelectedCatererId] = useState<number | null>(null);
  const [detailModal, setDetailModal] = useState<AdminCatererDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Action Dialogs
  const [suspendDialogCaterer, setSuspendDialogCaterer] = useState<AdminCatererListItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const filterStatus = queueTab === 'ALL' ? undefined : queueTab;

    Promise.all([
      fetchPlatformStats(controller.signal),
      fetchAdminCaterers(filterStatus, controller.signal),
      fetchAdminUsers(undefined, controller.signal),
    ])
      .then(([statsData, caterersData, usersData]) => {
        setStats(statsData);
        setCaterers(caterersData);
        setUsers(usersData);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load administration data.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [queueTab, reloadKey]);

  const handleOpenDetail = async (id: number) => {
    setSelectedCatererId(id);
    setDetailLoading(true);
    try {
      const detail = await fetchAdminCatererDetail(id);
      setDetailModal(detail);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to load caterer details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    setActionLoading(true);
    setActionError(null);
    try {
      await approveCaterer(id, 'Approved via Admin Moderation Queue.');
      setActionSuccess('Caterer profile approved! Now visible in public recommendations.');
      if (detailModal && detailModal.userId === id) {
        setDetailModal((prev) => (prev ? { ...prev, moderationStatus: 'APPROVED' } : null));
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Approval failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspendSubmit = async () => {
    if (!suspendDialogCaterer) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await suspendCaterer(suspendDialogCaterer.userId, suspendReason.trim() || undefined);
      setActionSuccess(`Caterer "${stripDemo(suspendDialogCaterer.businessName)}" suspended.`);
      setSuspendDialogCaterer(null);
      setSuspendReason('');
      if (detailModal && detailModal.userId === suspendDialogCaterer.userId) {
        setDetailModal((prev) => (prev ? { ...prev, moderationStatus: 'SUSPENDED' } : null));
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Suspension failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReinstate = async (id: number) => {
    setActionLoading(true);
    setActionError(null);
    try {
      await reinstateCaterer(id, 'Reinstated by administrator.');
      setActionSuccess('Caterer reinstated! Now visible publicly.');
      if (detailModal && detailModal.userId === id) {
        setDetailModal((prev) => (prev ? { ...prev, moderationStatus: 'APPROVED' } : null));
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Reinstatement failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleUserStatus = async (userItem: AdminUserItem) => {
    const nextStatus = userItem.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE';
    const actionLabel = nextStatus === 'DEACTIVATED' ? 'deactivate' : 'activate';

    if (!window.confirm(`Are you sure you want to ${actionLabel} account for ${stripDemo(userItem.fullName)}?`)) {
      return;
    }

    setActionLoading(true);
    setActionError(null);
    try {
      await updateUserStatus(userItem.id, nextStatus);
      setActionSuccess(`User account ${userItem.email} is now ${nextStatus}.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : `Failed to ${actionLabel} user.`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="container-app py-10 sm:py-12 space-y-8" style={{ backgroundColor: 'var(--color-bg)' }}>
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="text-primary" size={18} />
            <span className="eyebrow">Platform Administration</span>
          </div>
          <h1 className="heading-display mt-1 text-3xl sm:text-4xl text-ink">
            Moderation & System Management
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Logged in as Administrator <strong className="text-ink">{stripDemo(user?.fullName)}</strong>. Review business listings and account statuses.
          </p>
        </div>

        {/* Section Switcher */}
        <div className="flex rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface-raised)] p-1 shadow-card">
          <button
            type="button"
            onClick={() => setSection('moderation')}
            className={`min-h-9 rounded-[var(--radius-sm)] px-4 text-xs font-semibold transition-colors ${
              section === 'moderation'
                ? 'bg-primary text-canvas'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Caterer Moderation Queue
          </button>
          <button
            type="button"
            onClick={() => setSection('users')}
            className={`min-h-9 rounded-[var(--radius-sm)] px-4 text-xs font-semibold transition-colors ${
              section === 'users'
                ? 'bg-primary text-canvas'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            User Accounts ({users.length})
          </button>
        </div>
      </header>

      {/* Global Alerts */}
      {actionSuccess && (
        <div
          role="status"
          className="rounded-[var(--radius-sm)] border border-secondary-50 bg-secondary-50 p-3.5 text-sm text-secondary-600 flex items-center justify-between"
        >
          <span>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-secondary-600 hover:text-ink"
            aria-label="Dismiss alert"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 p-3.5 text-sm text-danger flex items-center justify-between"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-danger hover:text-ink"
            aria-label="Dismiss alert"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 p-3.5 text-sm text-danger flex items-center justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="rounded bg-primary px-3 py-1 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Platform Activity Metric Cards */}
      {stats && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Registered Users
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-ink">
              {stats.users.total}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.users.customers} cust • {stats.users.caterers} cat
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Events Planned
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-ink">
              {stats.events.total}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.events.active} submitted
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Enquiries
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-ink">
              {stats.enquiries.total}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.enquiries.sent + stats.enquiries.viewed + stats.enquiries.quoted} open
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Quotations
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-ink">
              {stats.quotations.total}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.quotations.accepted} accepted
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Agreements
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-secondary">
              {stats.agreements.accepted}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.agreements.cancelled} cancelled
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted block">
              Pending Review
            </span>
            <div className="mt-1 text-2xl font-bold font-display text-primary">
              {stats.catererModeration.pendingReview}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              {stats.catererModeration.approved} approved
            </p>
          </div>
        </section>
      )}

      {/* SECTION 1: Caterer Moderation Queue */}
      {section === 'moderation' && (
        <section className="space-y-6">
          {/* Moderation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div className="flex gap-2" role="tablist" aria-label="Moderation status filter">
              <button
                type="button"
                role="tab"
                aria-selected={queueTab === 'PENDING_REVIEW'}
                onClick={() => setQueueTab('PENDING_REVIEW')}
                className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  queueTab === 'PENDING_REVIEW'
                    ? 'bg-primary/20 text-primary border border-primary/40'
                    : 'bg-[var(--color-surface-hover)] text-ink-muted hover:text-ink'
                }`}
              >
                <AlertTriangle size={14} />
                Pending Review ({stats?.catererModeration.pendingReview ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={queueTab === 'APPROVED'}
                onClick={() => setQueueTab('APPROVED')}
                className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  queueTab === 'APPROVED'
                    ? 'bg-secondary-50 text-secondary border border-secondary/40'
                    : 'bg-[var(--color-surface-hover)] text-ink-muted hover:text-ink'
                }`}
              >
                <ShieldCheck size={14} />
                Approved ({stats?.catererModeration.approved ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={queueTab === 'SUSPENDED'}
                onClick={() => setQueueTab('SUSPENDED')}
                className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  queueTab === 'SUSPENDED'
                    ? 'bg-danger-50 text-danger border border-danger/40'
                    : 'bg-[var(--color-surface-hover)] text-ink-muted hover:text-ink'
                }`}
              >
                <ShieldAlert size={14} />
                Suspended ({stats?.catererModeration.suspended ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={queueTab === 'ALL'}
                onClick={() => setQueueTab('ALL')}
                className={`min-h-9 rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors ${
                  queueTab === 'ALL'
                    ? 'bg-primary text-canvas'
                    : 'bg-[var(--color-surface-hover)] text-ink-muted hover:text-ink'
                }`}
              >
                All Profiles
              </button>
            </div>
          </div>

          {/* Caterers List */}
          {loading ? (
            <div className="py-16 text-center">
              <Loader2 className="mx-auto animate-spin text-primary" size={32} />
              <p className="mt-2 text-sm text-ink-muted">Loading moderation items…</p>
            </div>
          ) : caterers.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-12 text-center">
              <CheckCircle2 size={36} className="mx-auto text-secondary-600 mb-2" />
              <h2 className="font-display text-lg font-semibold text-ink">
                Queue Clear
              </h2>
              <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                No caterer profiles currently match the "{queueTab}" filter.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {caterers.map((caterer) => (
                <article
                  key={caterer.userId}
                  className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-5 shadow-card hover:border-line-strong transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-ink">
                          {stripDemo(caterer.businessName)}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            caterer.moderationStatus === 'APPROVED'
                              ? 'bg-secondary-50 text-secondary'
                              : caterer.moderationStatus === 'PENDING_REVIEW'
                              ? 'bg-primary/20 text-primary'
                              : 'bg-danger-50 text-danger'
                          }`}
                        >
                          {caterer.moderationStatus}
                        </span>
                      </div>

                      <p className="text-xs text-ink-muted">
                        Owner: <strong>{stripDemo(caterer.ownerName)}</strong> ({caterer.ownerEmail}) • {caterer.baseCity}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pt-1">
                        <span>Capacity: {caterer.capacityMin}–{caterer.capacityMax} guests</span>
                        <span>•</span>
                        <span>
                          {caterer.priceMinPp && caterer.priceMaxPp
                            ? `₹${caterer.priceMinPp}–₹${caterer.priceMaxPp}/plate`
                            : 'Price unlisted'}
                        </span>
                        <span>•</span>
                        <span>Cuisines: {caterer.cuisines.join(', ') || 'None'}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenDetail(caterer.userId)}
                        disabled={actionLoading}
                      >
                        Review & History
                      </Button>

                      {caterer.moderationStatus === 'PENDING_REVIEW' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleApprove(caterer.userId)}
                            disabled={actionLoading}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setSuspendDialogCaterer(caterer)}
                            disabled={actionLoading}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {caterer.moderationStatus === 'APPROVED' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setSuspendDialogCaterer(caterer)}
                          disabled={actionLoading}
                        >
                          Suspend
                        </Button>
                      )}

                      {caterer.moderationStatus === 'SUSPENDED' && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleReinstate(caterer.userId)}
                          disabled={actionLoading}
                        >
                          Reinstate
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: User Account Management */}
      {section === 'users' && (
        <section className="space-y-4">
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-[var(--color-surface)] text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((item) => (
                    <tr key={item.id} className="hover:bg-primary-50/15 transition-colors">
                      <td className="py-3.5 px-5">
                        <span className="font-semibold text-ink block">{stripDemo(item.fullName)}</span>
                        <span className="text-xs text-ink-muted">{item.email}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs">
                        {item.role}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.status === 'ACTIVE'
                              ? 'bg-secondary-50 text-secondary-600'
                              : 'bg-danger-50 text-danger'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-muted">
                        {formatDisplayDate(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {item.id === user?.id ? (
                          <span className="text-xs text-ink-muted italic">Current Admin</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(item)}
                            disabled={actionLoading}
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-semibold border ${
                              item.status === 'ACTIVE'
                                ? 'border-danger/30 text-danger hover:bg-danger-50'
                                : 'border-secondary-600/30 text-secondary-600 hover:bg-secondary-50'
                            }`}
                          >
                            {item.status === 'ACTIVE' ? (
                              <><UserX size={12} /> Deactivate</>
                            ) : (
                              <><UserCheck size={12} /> Activate</>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* MODAL 1: Full Profile & Audit History Modal */}
      {selectedCatererId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-modal">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 id="detail-modal-title" className="font-display text-xl font-semibold text-ink">
                Caterer Profile & Review Audit
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedCatererId(null);
                  setDetailModal(null);
                }}
                className="text-ink-muted hover:text-ink transition-colors"
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            {detailLoading || !detailModal ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto animate-spin text-primary" size={28} />
                <p className="mt-2 text-xs text-ink-muted">Loading complete audit history…</p>
              </div>
            ) : (
              <div className="mt-4 space-y-5 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-ink">{stripDemo(detailModal.businessName)}</h3>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        detailModal.moderationStatus === 'APPROVED'
                          ? 'bg-secondary-50 text-secondary-600'
                          : detailModal.moderationStatus === 'PENDING_REVIEW'
                          ? 'bg-accent-50 text-accent-600'
                          : 'bg-danger-50 text-danger'
                      }`}
                    >
                      {detailModal.moderationStatus}
                    </span>
                  </div>
                  {detailModal.tagline && (
                    <p className="text-xs text-ink-muted italic mt-0.5">"{detailModal.tagline}"</p>
                  )}
                </div>

                <div className="rounded-[var(--radius-sm)] border border-line bg-canvas/50 p-3 text-xs space-y-1">
                  <p><strong>Owner:</strong> {stripDemo(detailModal.ownerName)} ({detailModal.ownerEmail})</p>
                  <p><strong>Phone:</strong> {detailModal.ownerPhone || 'Not provided'}</p>
                  <p><strong>Base City:</strong> {detailModal.baseCity}</p>
                  <p><strong>Service Areas:</strong> {detailModal.serviceAreas.join(', ') || 'None'}</p>
                  <p><strong>Cuisines:</strong> {detailModal.cuisines.join(', ') || 'None'}</p>
                  <p><strong>Capacity:</strong> {detailModal.capacityMin} – {detailModal.capacityMax} guests</p>
                  <p><strong>Advance Notice:</strong> {detailModal.advanceNoticeDays ?? 'None'} days</p>
                </div>

                {detailModal.intro && (
                  <div>
                    <strong className="text-xs font-semibold uppercase text-ink-muted block mb-1">
                      Business Introduction
                    </strong>
                    <p className="text-xs text-ink leading-relaxed bg-[var(--color-surface)] p-3 rounded border border-line">
                      {detailModal.intro}
                    </p>
                  </div>
                )}

                {/* Audit Trail */}
                <div className="border-t border-line pt-4">
                  <div className="flex items-center gap-1.5 mb-3 text-ink font-semibold text-xs uppercase tracking-wider">
                    <History size={14} className="text-primary" />
                    <span>Moderation Status History (Audit Trail)</span>
                  </div>

                  {detailModal.history.length === 0 ? (
                    <p className="text-xs text-ink-muted italic">
                      No status transitions recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detailModal.history.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[var(--radius-sm)] border border-line/70 bg-canvas/40 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between text-ink">
                            <span className="font-semibold">
                              {item.fromStatus ?? 'INITIAL'} &rarr; {item.toStatus}
                            </span>
                            <span className="text-ink-muted text-[11px]">
                              {formatDisplayDate(item.createdAt)}
                            </span>
                          </div>
                          <p className="text-ink-muted text-[11px] mt-0.5">
                            By admin: {stripDemo(item.actorName ?? 'System')}
                          </p>
                          {item.reason && (
                            <p className="mt-1 text-primary text-[11px]">
                              Reason: {item.reason}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-line pt-4 flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSelectedCatererId(null);
                      setDetailModal(null);
                    }}
                  >
                    Close
                  </Button>
                  {detailModal.moderationStatus === 'PENDING_REVIEW' && (
                    <Button
                      variant="primary"
                      onClick={() => handleApprove(detailModal.userId)}
                    >
                      Approve Profile
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: Suspend / Reject Dialog with Justification Reason */}
      {suspendDialogCaterer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-modal">
            <h2 id="suspend-dialog-title" className="font-display text-lg font-semibold text-danger flex items-center gap-2">
              <AlertTriangle size={18} />
              {suspendDialogCaterer.moderationStatus === 'PENDING_REVIEW'
                ? 'Reject / Suspend Profile'
                : 'Suspend Caterer Profile'}
            </h2>
            <p className="text-xs text-ink-muted mt-1">
              You are modifying moderation for <strong>{stripDemo(suspendDialogCaterer.businessName)}</strong>. This profile will be hidden from public discovery.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSuspendSubmit();
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label htmlFor="suspend-reason" className="block text-xs font-semibold text-ink mb-1">
                  Reason / Administrative Note (Optional)
                </label>
                <textarea
                  id="suspend-reason"
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="e.g. Missing business license documentation, policy non-compliance"
                  className="w-full rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface)] p-2.5 text-xs text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSuspendDialogCaterer(null);
                    setSuspendReason('');
                  }}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  type="submit"
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Saving…' : 'Confirm Suspension'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
