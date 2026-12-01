import { Link, NavLink } from 'react-router-dom';
import { EXTERNAL_LINK_PROPS, LINKEDIN_URL } from '../utils/links';

// Home leaves out the wordmark because its h1 is already the name.
export default function SiteHeader({ showName = true }) {
  return (
    <header
      className={`md:pl-40 flex items-baseline gap-4 ${showName ? 'justify-between' : 'justify-end'}`}
    >
      {showName && (
        <Link to="/" className="bib text-[28px] text-ink whitespace-nowrap">
          Caleb Hubbs
        </Link>
      )}
      <nav aria-label="Primary" className="meta flex gap-5 text-muted">
        <Link to="/#work" className="hover:text-ink">Work</Link>
        <NavLink
          to="/about"
          className={({ isActive }) => (isActive ? 'text-ink' : 'hover:text-ink')}
        >
          About
        </NavLink>
        {/* No resume PDF yet; LinkedIn stands in for it. */}
        <a href={LINKEDIN_URL} {...EXTERNAL_LINK_PROPS} className="hover:text-ink">Resume</a>
        <Link to="/#contact" className="hover:text-ink">Contact</Link>
      </nav>
    </header>
  );
}
