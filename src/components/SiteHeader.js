import { Link, NavLink } from 'react-router-dom';
import { EXTERNAL_LINK_PROPS, LINKEDIN_URL } from '../utils/links';

export default function SiteHeader() {
  return (
    <header className="meta flex flex-wrap items-baseline justify-between gap-4 md:pl-40">
      <Link to="/" className="text-ink">← Locker room</Link>
      <nav aria-label="Primary" className="flex flex-wrap gap-4 text-muted">
        <Link to="/text/#work" className="hover:text-ink">Work</Link>
        <NavLink
          to="/about"
          className={({ isActive }) => (isActive ? 'text-ink' : 'hover:text-ink')}
        >
          About
        </NavLink>
        {/* No resume PDF yet; LinkedIn stands in for it. */}
        <a href={LINKEDIN_URL} {...EXTERNAL_LINK_PROPS} className="hover:text-ink">Resume</a>
        <Link to="/text/#contact" className="hover:text-ink">Contact</Link>
      </nav>
    </header>
  );
}
