const STATUS_STYLES = {
  AVAILABLE: { label: 'Available', tone: 'ag-status-success' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'ag-status-neutral' },
  PENDING: { label: 'Pending Review', tone: 'ag-status-warning' },
  ACCEPTED: { label: 'Accepted', tone: 'ag-status-success' },
  REJECTED: { label: 'Rejected', tone: 'ag-status-danger' },
  ASSIGNED: { label: 'Assigned', tone: 'ag-status-info' },
  PICKED_UP: { label: 'Picked Up', tone: 'ag-status-info' },
  IN_TRANSIT: { label: 'In Transit', tone: 'ag-status-info' },
  DELIVERED: { label: 'Delivered', tone: 'ag-status-warning' },
  DELIVERED_PENDING_CONFIRMATION: {
    label: 'Delivered',
    tone: 'ag-status-warning',
  },
  CONFIRMED: { label: 'Delivery Confirmed', tone: 'ag-status-success' },
  COMPLETED: { label: 'Delivery Confirmed', tone: 'ag-status-success' },
};

function StatusBadge({ status, labelOverride }) {
  const key = String(status || '').trim().toUpperCase();
  const config = STATUS_STYLES[key] || {
    label: status || 'Unknown',
    tone: 'ag-status-neutral',
  };

  return <span className={`ag-status ${config.tone}`}>{labelOverride || config.label}</span>;
}

export default StatusBadge;
