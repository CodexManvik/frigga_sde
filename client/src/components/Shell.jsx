import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Roundel } from './Glyphs.jsx';
import Dialog from './Dialog.jsx';
import ServiceForm from './ServiceForm.jsx';
import { useToast } from './Toasts.jsx';

function MapIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h6v10h10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="4" cy="7" r="2.5" fill="var(--rail)" stroke="currentColor" strokeWidth="2" />
      <circle cx="10" cy="12" r="2.5" fill="var(--rail)" stroke="currentColor" strokeWidth="2" />
      <circle cx="20" cy="17" r="2.5" fill="var(--rail)" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {[6, 12, 18].map((y) => (
        <g key={y}>
          <circle cx="5" cy={y} r="2" fill="currentColor" />
          <path d={`M10 ${y}h10`} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

function ReadinessIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {[3, 9, 15].map((x) => (
        <rect key={x} x={x} y="9" width="5" height="6" rx="1" fill="currentColor" />
      ))}
      <path d="M3 19h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const NAV = [
  { to: '/', label: 'Map', icon: MapIcon, end: true },
  { to: '/services', label: 'Services', icon: ListIcon },
  { to: '/readiness', label: 'Readiness', icon: ReadinessIcon },
];

// Navy rail + top bar around every page.
export default function Shell({ children }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);

  function handleSearch(event) {
    event.preventDefault();
    const q = search.trim();
    navigate(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  }

  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <div className="rail__mark">
          <Roundel />
        </div>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="rail__link">
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <header className="topbar">
        <NavLink to="/" className="topbar__name">
          ServiceMap
        </NavLink>
        <form role="search" className="search-pill" onSubmit={handleSearch}>
          <SearchIcon />
          <label htmlFor="global-search" className="visually-hidden">
            Search services
          </label>
          <input
            id="global-search"
            type="search"
            placeholder="Search services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <button type="button" className="btn btn--primary" onClick={() => setAdding(true)}>
          <span aria-hidden="true">+</span> Add service
        </button>
      </header>

      <main className="work" id="main">
        {children}
      </main>

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add a service" width={720}>
        <ServiceForm
          onCancel={() => setAdding(false)}
          onSaved={(service) => {
            setAdding(false);
            toast.success(`${service.name} was added.`);
            navigate(`/services/${service.slug}`);
          }}
        />
      </Dialog>
    </div>
  );
}
