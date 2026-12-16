import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/authContextObject';
import { getRoleLabel } from '../../utils/roleUtils';
import Navbar from '../common/Navbar';
import UserIdNotice from '../common/UserIdNotice';

function DashboardLayout({
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  onRefresh,
  isRefreshing = false,
  headerAction,
  children,
}) {
  const { user } = useAuth();

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <div className="ag-dashboard">
        <aside className="ag-sidebar" aria-label="Workspace navigation">
          <div className="ag-sidebar-meta px-2 pb-3 mb-2 border-bottom border-white border-opacity-10">
            <div
              className="text-uppercase fw-bold"
              style={{ fontSize: 10.5, letterSpacing: '0.1em', color: '#9ec08a' }}
            >
              {getRoleLabel(user?.role)} Workspace
            </div>
            <div className="fw-bold text-white mt-1 text-truncate" style={{ fontSize: 15 }}>
              {user?.name || 'AgriLoop Member'}
            </div>
            <div className="text-truncate" style={{ fontSize: 12, color: '#adc2af' }}>
              {user?.email}
            </div>
            {user?.id && (
              <div className="mt-2">
                <span
                  className="badge rounded-pill"
                  style={{ background: 'rgba(220,235,199,0.16)', color: '#dcebc7', fontWeight: 700 }}
                >
                  Account #{user.id}
                </span>
              </div>
            )}
          </div>

          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                className={`ag-sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => onTabChange(tab.id)}
              >
                {Icon && <Icon size={17} />}
                <span className="flex-grow-1">{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: isActive ? '#183524' : 'rgba(255,255,255,0.12)',
                      color: isActive ? '#fff' : '#dcebc7',
                      fontSize: 11,
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <main className="ag-dashboard-main">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
            <div>
              <h1 className="mb-1" style={{ fontSize: 'clamp(24px, 2.8vw, 31px)', fontWeight: 800 }}>
                {title}
              </h1>
              {subtitle && (
                <p className="mb-0" style={{ color: '#657568', fontSize: 14 }}>
                  {subtitle}
                </p>
              )}
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              {onRefresh && (
                <button
                  type="button"
                  className="ag-btn-light"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw size={15} className={isRefreshing ? 'spin-icon' : ''} />
                  {isRefreshing ? 'Refreshing...' : 'Refresh'}
                </button>
              )}
              {headerAction}
            </div>
          </div>

          <UserIdNotice />

          {children}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
