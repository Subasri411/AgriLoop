import { Modal } from 'react-bootstrap';
import { AlertTriangle, CheckCircle2, CreditCard, ShieldAlert, XCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/roleUtils';

function DemoCheckoutModal({
  order,
  show,
  isProcessing = false,
  onSimulateSuccess,
  onSimulateFailure,
  onCancel,
}) {
  if (!order) return null;

  return (
    <Modal
      show={show}
      onHide={() => {
        if (!isProcessing) onCancel();
      }}
      centered
      backdrop="static"
    >
      <Modal.Header closeButton={!isProcessing} className="border-0 pb-0 px-4 pt-4">
        <Modal.Title className="d-flex align-items-center gap-2 fw-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>
          <CreditCard size={20} style={{ color: '#244c34' }} />
          <span>AgriLoop Simulated Checkout</span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body className="p-4">
        <div
          className="rounded-3 p-3 mb-3 d-flex align-items-start gap-2"
          style={{
            background: '#fff8e1',
            border: '1px solid #f0d58a',
            color: '#6b4e00',
            fontSize: 13.5,
          }}
        >
          <AlertTriangle size={18} className="mt-1 flex-shrink-0" />
          <div>
            <div className="fw-bold">Demo Payment – No Real Money</div>
            <div>
              Simulated local checkout mode is active. No real bank card, UPI, PAN, or Razorpay
              transfer is processed.
            </div>
          </div>
        </div>

        <div className="mb-3 small text-secondary d-flex flex-wrap justify-content-between gap-2">
          <span>
            Order <strong className="text-dark">#{order.purchaseRequestId}</strong> · Job{' '}
            <strong className="text-dark">#{order.transportJobId}</strong>
          </span>
          <span>
            Demo Ref: <code className="text-dark">{order.razorpayOrderId}</code>
          </span>
        </div>

        <div
          className="rounded-3 p-3 border mb-4"
          style={{ background: '#fbfcf8', borderColor: '#d7e2d3' }}
        >
          <div className="d-flex justify-content-between py-1 small">
            <span className="text-secondary">Residue Price (Farmer Allocation)</span>
            <strong className="text-dark">{formatCurrency(order.residueAmountInr)}</strong>
          </div>
          <div className="d-flex justify-content-between py-1 small">
            <span className="text-secondary">Transportation Fee (Collector Allocation)</span>
            <strong className="text-dark">{formatCurrency(order.transportFeeInr)}</strong>
          </div>
          <div className="d-flex justify-content-between py-1 small">
            <span className="text-secondary">AgriLoop Service Fee</span>
            <strong className="text-dark">{formatCurrency(order.serviceFeeInr)}</strong>
          </div>
          <div className="d-flex justify-content-between pt-2 mt-2 border-top">
            <span className="fw-bold" style={{ color: '#183524' }}>
              Total Payable (Simulated)
            </span>
            <strong className="fs-5" style={{ color: '#244c34' }}>
              {formatCurrency(order.totalAmountInr)}
            </strong>
          </div>
        </div>

        <div className="d-flex flex-column gap-2">
          <button
            type="button"
            className="ag-btn-primary w-100 justify-content-center py-2"
            disabled={isProcessing}
            onClick={() => onSimulateSuccess(order)}
          >
            <CheckCircle2 size={16} />
            {isProcessing ? 'Processing...' : 'Simulate Successful Payment'}
          </button>

          <button
            type="button"
            className="ag-btn-danger-soft w-100 justify-content-center py-2"
            disabled={isProcessing}
            onClick={() => onSimulateFailure(order)}
          >
            <XCircle size={16} />
            Simulate Failed Payment
          </button>

          <button
            type="button"
            className="ag-btn-light w-100 justify-content-center py-2"
            disabled={isProcessing}
            onClick={onCancel}
          >
            <ShieldAlert size={15} />
            Cancel Checkout
          </button>
        </div>
      </Modal.Body>
    </Modal>
  );
}

export default DemoCheckoutModal;
