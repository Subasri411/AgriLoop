function DashboardLoadingSkeleton({ cards = 3 }) {
  return (
    <div className="row g-3" aria-busy="true" aria-label="Loading workspace data">
      {Array.from({ length: cards }).map((_, idx) => (
        <div className="col-md-6 col-xl-4" key={idx}>
          <div className="ag-card p-4">
            <div className="ag-skeleton mb-3" style={{ height: 18, width: '45%' }} />
            <div className="ag-skeleton mb-2" style={{ height: 26, width: '75%' }} />
            <div className="ag-skeleton mb-3" style={{ height: 14, width: '90%' }} />
            <div className="ag-skeleton" style={{ height: 38, width: '100%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default DashboardLoadingSkeleton;
