import { Briefcase, ChevronDown, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useWorkspace, type WorkspaceType } from '../../lib/workspace';

interface WorkspaceItem {
  type: 'customer' | 'caterer';
  businessName?: string;
  moderationStatus?: string;
}

interface WorkspaceSwitcherProps {
  className?: string;
}

export function WorkspaceSwitcher({ className = '' }: WorkspaceSwitcherProps) {
  const { user } = useAuth();
  const { activeWorkspace, setActiveWorkspace } = useWorkspace();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || user.role !== 'CATERER') return;

    let active = true;
    api<{ workspaces: WorkspaceItem[] }>('/api/me/workspaces')
      .then((data) => {
        if (active && data.workspaces) {
          setWorkspaces(data.workspaces);
        }
      })
      .catch(() => {
        // Fallback to basic caterer workspace if network call fails
      });

    return () => {
      active = false;
    };
  }, [user]);

  // Close panel when clicking outside
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // Only render for CATERER role
  if (!user || user.role !== 'CATERER') {
    return null;
  }

  const catererWorkspace = workspaces.find((w) => w.type === 'caterer');
  const businessLabel = catererWorkspace?.businessName
    ? `My Business: ${catererWorkspace.businessName}`
    : 'My Business';

  const handleSwitch = (target: WorkspaceType) => {
    setActiveWorkspace(target);
    setOpen(false);
    if (target === 'caterer') {
      navigate('/dashboard');
    } else {
      navigate('/events');
    }
  };

  const currentLabel = activeWorkspace === 'caterer' ? businessLabel : 'Customer Space';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Switch workspace"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 text-xs font-medium transition-colors sm:text-sm"
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-line)',
          color: 'var(--color-ink)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--color-line-strong)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = 'var(--color-line)';
        }}
      >
        <span className="flex items-center gap-2 truncate">
          {activeWorkspace === 'caterer' ? (
            <Briefcase size={14} className="shrink-0" style={{ color: 'var(--color-primary)' }} />
          ) : (
            <User size={14} className="shrink-0" style={{ color: 'var(--color-primary)' }} />
          )}
          <span className="max-w-[150px] truncate">{currentLabel}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--color-ink-muted)' }}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-64 rounded-[var(--radius-md)] p-1.5 shadow-pop"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-line)',
          }}
        >
          <div
            className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--color-ink-faint)' }}
          >
            Switch Workspace
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSwitch('caterer')}
            className="mt-1 flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-sm transition-colors"
            style={{
              backgroundColor: activeWorkspace === 'caterer' ? 'var(--color-primary-50)' : 'transparent',
              color: activeWorkspace === 'caterer' ? 'var(--color-primary)' : 'var(--color-ink)',
              fontWeight: activeWorkspace === 'caterer' ? 600 : 400,
            }}
            onMouseEnter={(e) => {
              if (activeWorkspace !== 'caterer') {
                e.currentTarget.style.backgroundColor = 'var(--color-surface-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeWorkspace !== 'caterer') {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            <Briefcase
              size={15}
              className="shrink-0"
              style={{
                color: activeWorkspace === 'caterer' ? 'var(--color-primary)' : 'var(--color-ink-muted)',
              }}
            />
            <div className="flex flex-col truncate">
              <span className="truncate">{businessLabel}</span>
              <span className="text-[11px]" style={{ color: 'var(--color-ink-faint)' }}>
                Caterer Dashboard
              </span>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSwitch('customer')}
            className="mt-0.5 flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-sm transition-colors"
            style={{
              backgroundColor: activeWorkspace === 'customer' ? 'var(--color-primary-50)' : 'transparent',
              color: activeWorkspace === 'customer' ? 'var(--color-primary)' : 'var(--color-ink)',
              fontWeight: activeWorkspace === 'customer' ? 600 : 400,
            }}
            onMouseEnter={(e) => {
              if (activeWorkspace !== 'customer') {
                e.currentTarget.style.backgroundColor = 'var(--color-surface-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeWorkspace !== 'customer') {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            <User
              size={15}
              className="shrink-0"
              style={{
                color: activeWorkspace === 'customer' ? 'var(--color-primary)' : 'var(--color-ink-muted)',
              }}
            />
            <div className="flex flex-col truncate">
              <span className="truncate">Customer Space</span>
              <span className="text-[11px]" style={{ color: 'var(--color-ink-faint)' }}>
                Host & Event Management
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
