import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LayoutDashboard, Leaf, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/authContextObject';
import { getRoleHomePath, getRoleLabel } from '../../utils/roleUtils';

const LANDING_LINKS = [
  { href: '#categories', label: 'Residue Categories' },
  { href: '#workflow', label: 'Marketplace Flow' },
  { href: '#roles', label: 'Role Benefits' },
  { href: '#sustainability', label: 'Sustainability' },
];

function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isLanding = location.pathname === '/';
  const dashboardPath = getRoleHomePath(user?.role);
  const isOnDashboard = isAuthenticated && location.pathname === dashboardPath;

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="ag-nav">
      <div className="container">
        <div className="d-flex align-items-center justify-content-between py-3 gap-3">
          <Link to="/" className="ag-brand" onClick={() => setMobileOpen(false)}>
            <span className="ag-brand-mark">
              <Leaf size={19} />
            </span>
            <span className="ag-brand-text">
              Agri<span className="ag-brand-accent">Loop</span>
            </span>
          </Link>

          <nav className="d-none d-lg-flex align-items-center gap-4" aria-label="Primary">
            {isLanding ? (
              LANDING_LINKS.map((item) => (
                <a key={item.href} className="ag-nav-link" href={item.href}>
                  {item.label}
                </a>
              ))
            ) : (
              <>
                <Link className="ag-nav-link" to="/">
                  Marketplace Home
                </Link>
                {isAuthenticated && (
                  <Link
                    className={`ag-nav-link ${isOnDashboard ? 'active' : ''}`}
                    to={dashboardPath}
                  >
                    {getRoleLabel(user?.role)} Workspace
                  </Link>
                )}
              </>
            )}
          </nav>

          <div className="d-none d-lg-flex align-items-center gap-2">
            {isAuthenticated && user ? (
              <>
                <span className="ag-tag me-1">{getRoleLabel(user.role)}</span>
                {!isOnDashboard && (
                  <Link to={dashboardPath} className="ag-btn-light py-2 px-3">
                    <LayoutDashboard size={15} />
                    Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ag-btn-ghost"
                  title="Sign out"
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="ag-nav-link px-2">
                  Sign in
                </Link>
                <Link to="/register" className="ag-btn-primary py-2 px-3">
                  Get started <ArrowRight size={15} />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="ag-btn-ghost d-lg-none p-2"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="ag-mobile-drawer d-lg-none">
            <div className="d-flex flex-column gap-2">
              {isLanding ? (
                LANDING_LINKS.map((item) => (
                  <a
                    key={item.href}
                    className="ag-nav-link py-1"
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </a>
                ))
              ) : (
                <Link
                  className="ag-nav-link py-1"
                  to="/"
                  onClick={() => setMobileOpen(false)}
                >
                  Marketplace Home
                </Link>
              )}

              <hr className="my-2 border-secondary-subtle" />

              {isAuthenticated && user ? (
                <div className="d-flex flex-column gap-2">
                  <Link
                    to={dashboardPath}
                    className="ag-btn-primary"
                    onClick={() => setMobileOpen(false)}
                  >
                    <LayoutDashboard size={16} />
                    Open {getRoleLabel(user.role)} Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="ag-btn-light"
                  >
                    <LogOut size={16} />
                    Sign out ({user.name || user.email})
                  </button>
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  <Link
                    to="/login"
                    className="ag-btn-light"
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="ag-btn-primary"
                    onClick={() => setMobileOpen(false)}
                  >
                    Get started <ArrowRight size={15} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default Navbar;
