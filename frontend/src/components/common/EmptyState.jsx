function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="ag-card p-5 text-center">
      {Icon && (
        <div
          className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center"
          style={{
            width: 54,
            height: 54,
            borderRadius: 14,
            background: '#edf4e5',
            color: '#244c34',
          }}
        >
          <Icon size={24} />
        </div>
      )}
      <h5 className="fw-bold mb-2">{title}</h5>
      <p className="mx-auto mb-0" style={{ maxWidth: 440, color: '#657568', fontSize: 14 }}>
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
