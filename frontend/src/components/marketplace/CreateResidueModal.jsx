import { useState } from 'react';
import { Modal } from 'react-bootstrap';
import { Plus } from 'lucide-react';

const UNIT_OPTIONS = ['Tons', 'Kg', 'Quintals', 'Bales'];

const PRESET_RESIDUES = [
  'Rice Straw',
  'Wheat Straw',
  'Sugarcane Bagasse',
  'Coconut Residue',
  'Rice Husk',
  'Corn Stover',
];

const INITIAL_FORM = {
  residueType: '',
  quantity: '',
  minOrderQuantity: '',
  unit: 'Tons',
  pricePerUnit: '',
  location: '',
  description: '',
};

function CreateResidueModal({ show, onHide, onCreate, isSubmitting = false, defaultLocation = '' }) {
  const [form, setForm] = useState({
    ...INITIAL_FORM,
    location: defaultLocation,
  });
  const [error, setError] = useState('');

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(form.quantity);
    const minQty = Number(form.minOrderQuantity);
    const price = Number(form.pricePerUnit);

    if (!form.residueType.trim()) {
      setError('Please enter the residue type (e.g. Rice Straw, Wheat Straw).');
      return;
    }
    if (!qty || Number.isNaN(qty) || qty <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (form.minOrderQuantity === '' || Number.isNaN(minQty) || minQty <= 0) {
      setError(`Minimum order quantity must be greater than zero (${form.unit}).`);
      return;
    }
    if (minQty > qty) {
      setError(`Minimum order quantity cannot exceed listed quantity (${qty} ${form.unit}).`);
      return;
    }
    if (form.pricePerUnit === '' || Number.isNaN(price) || price < 0) {
      setError('Please enter a valid price per unit.');
      return;
    }
    if (!form.location.trim()) {
      setError('Please enter the pickup location.');
      return;
    }

    setError('');
    const ok = await onCreate(form);
    if (ok) {
      setForm({ ...INITIAL_FORM, location: defaultLocation });
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton className="border-0 pb-0 px-4 pt-4">
        <Modal.Title className="fw-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>
          Publish New Residue Listing
        </Modal.Title>
      </Modal.Header>

      <Modal.Body className="p-4">
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

          <div>
            <label className="ag-label" htmlFor="residueTypeInput">
              Residue Type *
            </label>
            <div className="d-flex flex-wrap gap-2 mb-2">
              {PRESET_RESIDUES.map((preset) => {
                const active = form.residueType.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    className={active ? 'ag-btn-primary py-1 px-2' : 'ag-btn-light py-1 px-2'}
                    style={{ fontSize: 12, borderRadius: 999 }}
                    onClick={() => setForm((prev) => ({ ...prev, residueType: preset }))}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <input
              id="residueTypeInput"
              type="text"
              className="ag-input"
              placeholder="e.g., Rice Straw, Wheat Straw, Sugarcane Bagasse, Coconut Residue"
              value={form.residueType}
              onChange={handleChange('residueType')}
              required
            />
          </div>

          <div className="row g-3">
            <div className="col-sm-4">
              <label className="ag-label" htmlFor="residueQtyInput">
                Quantity ({form.unit}) *
              </label>
              <input
                id="residueQtyInput"
                type="number"
                step="any"
                min="0.01"
                className="ag-input"
                placeholder="e.g., 15"
                value={form.quantity}
                onChange={handleChange('quantity')}
                required
              />
            </div>

            <div className="col-sm-4">
              <label className="ag-label" htmlFor="residueMinOrderInput">
                Min Order ({form.unit}) *
              </label>
              <input
                id="residueMinOrderInput"
                type="number"
                step="any"
                min="0.01"
                max={form.quantity || undefined}
                className="ag-input"
                placeholder="e.g., 2"
                value={form.minOrderQuantity}
                onChange={handleChange('minOrderQuantity')}
                required
              />
            </div>

            <div className="col-sm-4">
              <label className="ag-label" htmlFor="residueUnitSelect">
                Unit *
              </label>
              <select
                id="residueUnitSelect"
                className="ag-select"
                value={form.unit}
                onChange={handleChange('unit')}
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-secondary" style={{ fontSize: 12, marginTop: -6 }}>
            Minimum order quantity uses the same unit ({form.unit}) as the total listing quantity.
          </div>

          <div className="row g-3">
            <div className="col-sm-6">
              <label className="ag-label" htmlFor="residuePriceInput">
                Price per Unit (INR) *
              </label>
              <input
                id="residuePriceInput"
                type="number"
                step="any"
                min="0"
                className="ag-input"
                placeholder="e.g., 2400"
                value={form.pricePerUnit}
                onChange={handleChange('pricePerUnit')}
                required
              />
            </div>

            <div className="col-sm-6">
              <label className="ag-label" htmlFor="residueLocationInput">
                Location *
              </label>
              <input
                id="residueLocationInput"
                type="text"
                className="ag-input"
                placeholder="e.g., Karnal, Haryana"
                value={form.location}
                onChange={handleChange('location')}
                required
              />
            </div>
          </div>

          <div>
            <label className="ag-label" htmlFor="residueDescInput">
              Description &amp; Quality Notes
            </label>
            <textarea
              id="residueDescInput"
              rows={3}
              className="ag-textarea"
              placeholder="Moisture level, baling/packaging format, pickup access..."
              value={form.description}
              onChange={handleChange('description')}
            />
          </div>

          <div className="d-flex justify-content-end gap-2 mt-2">
            <button type="button" className="ag-btn-light" onClick={onHide}>
              Cancel
            </button>
            <button type="submit" className="ag-btn-primary" disabled={isSubmitting}>
              <Plus size={16} />
              {isSubmitting ? 'Publishing...' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  );
}

export default CreateResidueModal;
