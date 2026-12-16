import { useState } from 'react';
import { Modal } from 'react-bootstrap';
import { ArrowRight, MapPin, Package, ShieldCheck } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/roleUtils';
import { getResidueImage, handleImageError } from '../../utils/residueMedia';
import StatusBadge from '../common/StatusBadge';

function ResidueDetailModal({
  listing,
  show,
  onHide,
  onSubmitRequest,
  isSubmitting = false,
  canRequest = false,
}) {
  const [requestedQuantity, setRequestedQuantity] = useState('');
  const [localError, setLocalError] = useState('');
  const [lastListingId, setLastListingId] = useState(null);

  if (listing && listing.id !== lastListingId) {
    setLastListingId(listing.id);
    setRequestedQuantity('');
    setLocalError('');
  }

  if (!listing) return null;

  const isAvailable =
    String(listing.availability || '').toLowerCase() === 'available' &&
    Number(listing.quantity) > 0;

  const qtyNumber = Number(requestedQuantity);
  const estimatedTotal =
    !Number.isNaN(qtyNumber) && qtyNumber > 0
      ? qtyNumber * Number(listing.pricePerUnit || 0)
      : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!qtyNumber || qtyNumber <= 0) {
      setLocalError('Requested quantity must be greater than zero.');
      return;
    }
    if (qtyNumber > Number(listing.quantity)) {
      setLocalError(
        `Requested quantity cannot exceed available stock (${formatNumber(listing.quantity)} ${listing.unit}).`,
      );
      return;
    }
    setLocalError('');
    await onSubmitRequest({
      residueId: listing.id,
      requestedQuantity: qtyNumber,
    });
  };

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Modal.Header closeButton className="border-0 pb-0 px-4 pt-4">
        <Modal.Title className="fw-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>
          {listing.residueType}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body className="p-4">
        <div className="row g-4">
          <div className="col-md-5">
            <img
              src={getResidueImage(listing.residueType)}
              alt={listing.residueType}
              onError={handleImageError}
              style={{
                width: '100%',
                height: 230,
                objectFit: 'cover',
                borderRadius: 14,
              }}
            />
            <div className="mt-3 d-flex align-items-center justify-content-between">
              <StatusBadge status={listing.availability} />
              <span className="text-secondary small fw-semibold">
                Listing #{listing.id} · Farmer #{listing.farmerId}
              </span>
            </div>
          </div>

          <div className="col-md-7">
            <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: 14, color: '#556759' }}>
              <span className="d-inline-flex align-items-center gap-1">
                <Package size={16} style={{ color: '#6d914b' }} />
                <strong>{formatNumber(listing.quantity)}</strong> {listing.unit} available
              </span>
              <span className="d-inline-flex align-items-center gap-1">
                <MapPin size={16} style={{ color: '#6d914b' }} />
                {listing.location}
              </span>
            </div>

            <div className="p-3 rounded-3 mb-3" style={{ background: '#f4f7ef', border: '1px solid #e3ebe0' }}>
              <div className="small text-secondary fw-semibold">Price per {listing.unit}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#1d3d2a', fontFamily: 'Manrope, sans-serif' }}>
                {formatCurrency(listing.pricePerUnit)}
              </div>
            </div>

            <p style={{ fontSize: 14, color: '#556759', lineHeight: 1.7 }}>
              {listing.description || 'No additional description provided by the farmer.'}
            </p>

            {canRequest && (
              <form onSubmit={handleSubmit} className="mt-4 pt-3 border-top">
                <label className="ag-label" htmlFor="requestQtyInput">
                  Submit Purchase Request ({listing.unit})
                </label>

                {!isAvailable ? (
                  <div className="alert alert-warning py-2 small mb-0">
                    This listing is currently marked unavailable for new purchase requests.
                  </div>
                ) : (
                  <>
                    <div className="d-flex flex-wrap gap-2">
                      <input
                        id="requestQtyInput"
                        type="number"
                        step="any"
                        min="0.01"
                        max={listing.quantity}
                        className="ag-input"
                        style={{ maxWidth: 210 }}
                        placeholder={`Max ${formatNumber(listing.quantity)} ${listing.unit}`}
                        value={requestedQuantity}
                        onChange={(e) => setRequestedQuantity(e.target.value)}
                        required
                      />
                      <button
                        type="submit"
                        className="ag-btn-primary"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Submitting...' : 'Send Purchase Request'}
                        <ArrowRight size={15} />
                      </button>
                    </div>

                    {estimatedTotal > 0 && (
                      <div className="mt-2 small fw-semibold" style={{ color: '#244c34' }}>
                        Estimated order value: {formatCurrency(estimatedTotal)}
                      </div>
                    )}

                    {localError && (
                      <div className="text-danger small mt-2 fw-semibold">{localError}</div>
                    )}

                    <div className="mt-2 d-flex align-items-center gap-1 text-secondary" style={{ fontSize: 12 }}>
                      <ShieldCheck size={14} style={{ color: '#6d914b' }} />
                      Farmer approval automatically creates a transport job for collectors.
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
}

export default ResidueDetailModal;
