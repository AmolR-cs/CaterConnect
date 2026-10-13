import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';

export function NotFoundPage() {
  return (
    <div style={{ backgroundColor: 'var(--color-bg)', minHeight: '100vh' }}>
      <div className="container-app flex items-center justify-center py-20">
        <div className="max-w-md text-center">
          <span
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
          >
            <Compass size={28} strokeWidth={1.75} aria-hidden />
          </span>
          <h1 className="heading-display mt-5 text-3xl sm:text-4xl text-ink">Page not found</h1>
          <p className="mt-3 text-ink-muted">
            The page you're looking for doesn't exist or may have moved. Check the address, or pick a
            destination below.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/" className={buttonClasses('primary', 'md')}>
              Go home
            </Link>
            <Link to="/discover" className={buttonClasses('secondary', 'md')}>
              Browse caterers
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
