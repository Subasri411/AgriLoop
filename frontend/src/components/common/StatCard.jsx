function StatCard({ icon: Icon, label, value, subtitle }) {
  return (
    <div className="ag-stat-card">
      <div className="d-flex align-items-start justify-content-between gap-3">
        <div>
          <div className="text-uppercase fw-bold text-secondary" style={{ fontSize: 11, letterSpacing: '0.07em' }}>
            {label}
          </div>
          <div
            className="mt-2 fw-extrabold"
            style={{
              fontFamily: 'Manrope, sans-serif',
              fontSize: 28,
              lineHeight: 1.1,
              color: '#1d3d2a',
              fontWeight: 800,
            }}
          >
            {value}
          </div>
          {subtitle && (
            <div className="mt-2" style={{ fontSize: 12.5, color: '#657568' }}>
              {subtitle}
            </div>
          )}
        </div>
        {Icon && (
          <div className="ag-stat-icon">
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  );
}

export default StatCard;
