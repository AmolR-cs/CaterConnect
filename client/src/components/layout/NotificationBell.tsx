import { Bell, BellRing, Check, CheckCheck, ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationDto,
} from '../../lib/notifications';

const POLL_INTERVAL_MS = 30_000; // 30 s polling

function timeAgo(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationBell() {
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await fetchNotifications(signal);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // silently ignore network errors for polling
    }
  }, []);

  // Initial load + polling
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const interval = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [load]);

  // Close panel when clicking outside
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        !buttonRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  async function handleMarkRead(id: number) {
    await markNotificationRead(id).catch(() => null);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  }

  async function handleMarkAll() {
    setLoading(true);
    await markAllNotificationsRead().catch(() => null);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    setLoading(false);
  }

  const hasUnread = unreadCount > 0;

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        id="notification-bell"
        aria-label={hasUnread ? `${unreadCount} unread notifications` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] transition-colors"
        style={{ color: hasUnread ? 'var(--color-primary)' : 'var(--color-ink-muted)' }}
        onMouseEnter={(e) =>
          ((e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--color-surface-hover)')
        }
        onMouseLeave={(e) =>
          ((e.currentTarget as HTMLButtonElement).style.backgroundColor = 'transparent')
        }
      >
        {hasUnread ? <BellRing size={20} aria-hidden /> : <Bell size={20} aria-hidden />}
        {hasUnread && (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold"
            style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-canvas)' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-[var(--radius-lg)] shadow-pop"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-line)',
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: 'var(--color-line)' }}
          >
            <h2 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Notifications
            </h2>
            {hasUnread && (
              <button
                type="button"
                onClick={() => void handleMarkAll()}
                disabled={loading}
                className="flex items-center gap-1 text-xs font-medium transition-colors"
                style={{ color: 'var(--color-primary)' }}
                aria-label="Mark all notifications as read"
              >
                <CheckCheck size={13} aria-hidden />
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <ul
            role="list"
            aria-label="Notification list"
            className="max-h-[360px] overflow-y-auto"
          >
            {notifications.length === 0 ? (
              <li className="px-4 py-8 text-center">
                <Bell
                  size={28}
                  className="mx-auto mb-2"
                  style={{ color: 'var(--color-ink-muted)', opacity: 0.4 }}
                  aria-hidden
                />
                <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
                  No notifications yet
                </p>
              </li>
            ) : (
              notifications.map((n) => (
                <li
                  key={n.id}
                  className="relative border-b last:border-b-0"
                  style={{
                    borderColor: 'var(--color-line)',
                    backgroundColor: n.isRead ? 'transparent' : 'rgba(214,173,101,0.04)',
                  }}
                >
                  <div className="flex items-start gap-3 px-4 py-3">
                    {/* Unread dot */}
                    <span
                      aria-hidden
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: n.isRead ? 'transparent' : 'var(--color-primary)',
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-sm font-medium leading-snug"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {n.title}
                      </p>
                      <p
                        className="mt-0.5 text-xs leading-relaxed line-clamp-2"
                        style={{ color: 'var(--color-ink-muted)' }}
                      >
                        {n.body}
                      </p>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--color-ink-muted)', opacity: 0.7 }}>
                        {timeAgo(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {n.link && (
                        <Link
                          to={n.link}
                          onClick={() => {
                            if (!n.isRead) void handleMarkRead(n.id);
                            setOpen(false);
                          }}
                          aria-label={`Go to ${n.title}`}
                          className="rounded p-1 transition-colors"
                          style={{ color: 'var(--color-primary)' }}
                        >
                          <ExternalLink size={13} aria-hidden />
                        </Link>
                      )}
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(n.id)}
                          aria-label="Mark as read"
                          className="rounded p-1 transition-colors"
                          style={{ color: 'var(--color-ink-muted)' }}
                        >
                          <Check size={13} aria-hidden />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
