import { MapPin, Package, Scale, User } from 'lucide-react';
import {
  formatCurrency,
  formatFarmerAttribution,
  formatNumber,
  getEffectiveMinOrderQuantity,
} from '../../utils/roleUtils';
import { getResidueImage, handleImageError } from '../../utils/residueMedia';
import StatusBadge from '../common/StatusBadge';

function ResidueCard({ listing, actions, onInspect }) {
  const effectiveMin = getEffectiveMinOrderQuantity(listing);

  return (
    <article className="ag-residue-card">
      <div className="ag-residue-img-wrap">
        <img
          src={getResidueImage(listing.residueType)}
          alt={listing.residueType || 'Agricultural residue'}
          className="ag-residue-img"
          loading="lazy"
          onError={handleImageError}
        />
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
          }}
        >
          <StatusBadge status={listing.availability || 'Available'} />
        </div>
      </div>

      <div className="ag-residue-content">
        <div className="d-flex align-items-start justify-content-between gap-2">
          <h3 className="mt-0 mb-1" style={{ fontSize: 19 }}>
            {listing.residueType}
          </h3>
          <span className="ag-tag flex-shrink-0">#{listing.id}</span>
        </div>

        <div className="d-flex align-items-center gap-1 mt-1" style={{ fontSize: 12.5, color: '#244c34', fontWeight: 600 }}>
          <User size={13} style={{ color: '#6c914b', flexShrink: 0 }} />
          <span className="text-truncate">{formatFarmerAttribution(listing)}</span>
        </div>

        <div className="d-flex flex-wrap gap-3 my-2" style={{ fontSize: 13, color: '#506354' }}>
          <span className="d-inline-flex align-items-center gap-1">
            <Package size={14} style={{ color: '#6c914b', flexShrink: 0 }} />
            <strong>{formatNumber(listing.quantity)}</strong> {listing.unit}
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <Scale size={14} style={{ color: '#6c914b', flexShrink: 0 }} />
            Min: <strong>{formatNumber(effectiveMin)}</strong> {listing.unit}
          </span>
          <span className="d-inline-flex align-items-center gap-1 text-truncate" style={{ maxWidth: 220 }}>
            <MapPin size={14} style={{ color: '#6c914b', flexShrink: 0 }} />
            <span className="text-truncate">{listing.location || 'Location not specified'}</span>
          </span>
        </div>

        <p className="mb-3 flex-grow-1" style={{ fontSize: 13.5, color: '#5b6c5e', lineHeight: 1.6 }}>
          {listing.description || 'Agricultural by-product ready for industrial reuse and collection.'}
        </p>

        <div className="pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <div style={{ fontSize: 11, color: '#6d7d70', fontWeight: 700, textTransform: 'uppercase' }}>
              Unit Price
            </div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#183524', fontFamily: 'Manrope, sans-serif' }}>
              {formatCurrency(listing.pricePerUnit)}
              <span style={{ fontSize: 12, fontWeight: 600, color: '#6d7d70' }}> / {listing.unit}</span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {onInspect && (
              <button
                type="button"
                className="ag-btn-light py-2 px-3"
                onClick={() => onInspect(listing)}
              >
                Details
              </button>
            )}
            {actions}
          </div>
        </div>
      </div>
    </article>
  );
}

export default ResidueCard;
