import { Link } from 'react-router-dom';

import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-app grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark size={24} />
            <span className="font-display text-lg font-semibold tracking-tight">
              Cater<span className="text-primary">Connect</span>
            </span>
          </div>
          <p className="mt-3 max-w-xs text-sm text-ink-muted">
            Discover catering services that match your event, guest count, cuisine, location, and
            budget — all in one place.
          </p>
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
          links={[{ to: '/register', label: 'Join as a Caterer' }, { to: '/signin', label: 'Business Sign In' }]}
        />
        <FooterColumn
          title="Platform"
          links={[
            { to: '/signin', label: 'Sign In' },
            { to: '/register', label: 'Get Started' },
          ]}
        />
      </div>

      <div className="border-t border-line">
        <div className="container-app flex flex-col gap-2 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} CaterConnect — academic mini-project.</span>
          <span>Demonstration data on this platform is labeled “Demo”.</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.to} className="text-sm text-ink-muted transition-colors hover:text-primary">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
