import { useState } from 'react';
import { Info } from 'lucide-react';
import { useAuth } from '../../context/authContextObject';
import { ROLES, normalizeRole } from '../../utils/roleUtils';

function UserIdNotice() {
  const { user, captureUserId } = useAuth();
  const [showManual, setShowManual] = useState(false);
  const [inputId, setInputId] = useState('');
  const [error, setError] = useState('');

  if (!user || user.id) return null;

  const role = normalizeRole(user.role);

  let guidance =
    'Your session is active, but the backend login endpoint does not return your numeric account ID.';
  if (role === ROLES.FARMER) {
    guidance =
      'Your session is active. Creating a new listing will automatically link your Farmer account ID on this browser so your listings and incoming requests can load.';
  } else if (role === ROLES.INDUSTRY) {
    guidance =
      'You can browse and search all available residues right now. Submitting a purchase request will automatically link your Industry account ID on this browser to load your order history.';
  } else if (role === ROLES.COLLECTOR) {
    guidance =
      'You can browse available transport jobs below. Because the backend login endpoint does not return your Collector account ID, sign in on the browser used for registration or link your Collector ID below to accept and manage jobs.';
  }

  const handleLink = (e) => {
    e.preventDefault();
    const numeric = Number(inputId.trim());
    if (!Number.isInteger(numeric) || numeric <= 0) {
      setError('Please enter a valid positive numeric account ID.');
      return;
    }
    setError('');
    captureUserId(numeric);
  };

  return (
    <div
      className="ag-card p-3 mb-4"
      style={{
        background: '#f7faef',
        borderColor: '#d5e2c6',
      }}
    >
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
        <div className="d-flex align-items-start gap-2" style={{ maxWidth: 760 }}>
          <Info size={18} className="mt-1 flex-shrink-0" style={{ color: '#5c8240' }} />
          <div>
            <div className="fw-bold" style={{ fontSize: 13.5, color: '#1d3d2a' }}>
              Account ID sync note
            </div>
            <div style={{ fontSize: 13, color: '#556759', lineHeight: 1.55 }}>
              {guidance}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="ag-btn-ghost py-1 px-2"
          style={{ fontSize: 12.5 }}
          onClick={() => setShowManual((prev) => !prev)}
        >
          {showManual ? 'Hide ID option' : 'Link Account ID'}
        </button>
      </div>

      {showManual && (
        <form onSubmit={handleLink} className="mt-3 pt-3 border-top d-flex flex-wrap align-items-center gap-2">
          <input
            type="number"
            min="1"
            className="ag-input"
            style={{ maxWidth: 210 }}
            placeholder="Numeric Account ID"
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
          />
          <button type="submit" className="ag-btn-primary py-2 px-3">
            Link to session
          </button>
          {error && <span className="text-danger small ms-2">{error}</span>}
        </form>
      )}
    </div>
  );
}

export default UserIdNotice;
