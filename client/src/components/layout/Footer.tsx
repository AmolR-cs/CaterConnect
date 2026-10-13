import { Link } from 'react-router-dom';

import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer
      className="border-t"
      style={{
        borderColor: 'var(--color-line)',
        backgroundColor: 'var(--color-canvas)',
      }}
    >
      <div className="container-app grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        {/* Brand column */}
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark size={24} />
            <span
              className="font-display text-lg font-semibold tracking-tight"
              style={{ color: 'var(--color-ink)' }}
            >
              Cater<span style={{ color: 'var(--color-primary)' }}>Connect</span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
            Intelligent catering discovery — match your event, guest count, cuisine,
            location, and budget in one place.
          </p>
          {/* Gold accent line */}
          <span
            className="mt-5 block h-px w-12 rounded"
            style={{ background: 'linear-gradient(90deg, var(--color-primary), transparent)' }}
          />
        </div>

        <FooterColumn
          title="For Customers"
          links={[
            { to: '/discover', label: 'Discover Caterers' },
            { to: '/register', label: 'Start an Event' },
            { to: '/#how-it-works', label: 'How It Works' },
          ]}
        />
        <FooterColumn
          title="For Caterers"
          links={[
            { to: '/register', label: 'Join as a Caterer' },
            { to: '/signin', label: 'Business Sign In' },
          ]}
        />
        <FooterColumn
          title="Platform"
          links={[
            { to: '/signin', label: 'Sign In' },
            { to: '/register', label: 'Get Started' },
          ]}
        />
      </div>

      <div className="border-t" style={{ borderColor: 'var(--color-line)' }}>
        <div
          className="container-app flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between"
          style={{ color: 'var(--color-ink-faint)' }}
        >
          <span>© {new Date().getFullYear()} CaterConnect — academic demonstration project.</span>
          <span>Caterer data shown here is for demonstration purposes only.</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2
        className="text-xs font-semibold uppercase tracking-widest"
        style={{ color: 'var(--color-ink-muted)' }}
      >
        {title}
      </h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              to={link.to}
              className="text-sm transition-colors"
              style={{ color: 'var(--color-ink-muted)' }}
              onMouseEnter={(e) =>
                ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-primary)')
              }
              onMouseLeave={(e) =>
                ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-ink-muted)')
              }
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
