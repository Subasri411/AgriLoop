const STEPS = [
  { key: 'AVAILABLE', label: 'Job Created' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'DELIVERED_PENDING_CONFIRMATION', label: 'Delivered' },
  { key: 'COMPLETED', label: 'Confirmed' },
];

const STAGE_INDEX = {
  AVAILABLE: 0,
  ASSIGNED: 1,
  IN_TRANSIT: 2,
  DELIVERED_PENDING_CONFIRMATION: 3,
  COMPLETED: 4,
};

function TransportProgressStepper({ status }) {
  const normalized = String(status || '').trim().toUpperCase();
  const activeIndex = STAGE_INDEX[normalized] ?? 0;

  return (
    <div className="ag-stepper" aria-label="Transport lifecycle progress">
      {STEPS.map((step, index) => {
        const isCompleted = index < activeIndex || normalized === 'COMPLETED';
        const isCurrent = index === activeIndex && normalized !== 'COMPLETED';
        const cls = isCompleted ? 'done' : isCurrent ? 'current' : '';
        return (
          <div key={step.key} className={`ag-stepper-node ${cls}`}>
            <div style={{ fontSize: 10, opacity: 0.78 }}>Step {index + 1}</div>
            <div>{step.label}</div>
          </div>
        );
      })}
    </div>
  );
}

export default TransportProgressStepper;
