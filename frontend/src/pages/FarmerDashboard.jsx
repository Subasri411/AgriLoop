import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  IndianRupee,
  Info,
  LayoutGrid,
  Package,
  Plus,
  Sprout,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import { createResidue, deleteResidue, getFarmerResidues } from '../api/residueApi';
import {
  acceptPurchaseRequest,
  getFarmerRequests,
  rejectPurchaseRequest,
} from '../api/requestApi';
import { getFarmerPayouts } from '../api/paymentApi';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getEffectiveMinOrderQuantity,
} from '../utils/roleUtils';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardLoadingSkeleton from '../components/common/DashboardLoadingSkeleton';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ResidueCard from '../components/marketplace/ResidueCard';
import CreateResidueModal from '../components/marketplace/CreateResidueModal';

async function fetchFarmerWorkspace(farmerId) {
  const [farmerListings, farmerRequests, farmerPayouts] = await Promise.all([
    getFarmerResidues(farmerId),
    getFarmerRequests(farmerId),
    getFarmerPayouts(farmerId),
  ]);
  return {
    listings: Array.isArray(farmerListings) ? farmerListings : [],
    requests: Array.isArray(farmerRequests) ? farmerRequests : [],
    payouts: Array.isArray(farmerPayouts) ? farmerPayouts : [],
  };
}

function FarmerDashboard() {
  const { user, captureUserId } = useAuth();
  const userId = user?.id ?? null;
  const [activeTab, setActiveTab] = useState('overview');
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadData = useCallback(async () => {
    if (!userId) {
      setListings([]);
      setRequests([]);
      setPayouts([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const data = await fetchFarmerWorkspace(userId);
      setListings(data.listings);
      setRequests(data.requests);
      setPayouts(data.payouts);
    } catch (err) {
      setError(err.message || 'Unable to load farmer workspace data.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    if (!userId) return undefined;

    fetchFarmerWorkspace(userId)
      .then((data) => {
        if (!active) return;
        setListings(data.listings);
        setRequests(data.requests);
        setPayouts(data.payouts);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load farmer workspace data.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const handleWindowFocus = () => {
      fetchFarmerWorkspace(userId)
        .then((data) => {
          if (!active) return;
          setListings(data.listings);
          setRequests(data.requests);
          setPayouts(data.payouts);
        })
        .catch(() => {
          // Keep current state if background focus sync fails
        });
    };

    window.addEventListener('focus', handleWindowFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [userId]);

  const listingById = useMemo(() => {
    const map = new Map();
    listings.forEach((item) => map.set(item.id, item));
    return map;
  }, [listings]);

  const stats = useMemo(() => {
    const activeListings = listings.filter(
      (l) => String(l.availability || '').toLowerCase() === 'available',
    ).length;
    const totalVolume = listings.reduce((sum, l) => sum + Number(l.quantity || 0), 0);
    const pendingRequests = requests.filter((r) => r.status === 'PENDING').length;
    const acceptedRequests = requests.filter((r) => r.status === 'ACCEPTED').length;
    const eligiblePayoutTotal = payouts
      .filter((p) => p.status === 'ELIGIBLE')
      .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
    const pendingPayoutTotal = payouts
      .filter((p) => p.status === 'PENDING')
      .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
    return {
      activeListings,
      totalVolume,
      pendingRequests,
      acceptedRequests,
      eligiblePayoutTotal,
      pendingPayoutTotal,
    };
  }, [listings, requests, payouts]);

  const handleCreateResidue = async (formValues) => {
    setIsCreating(true);
    setError('');
    try {
      const created = await createResidue(formValues);
      if (created?.farmerId) {
        captureUserId(created.farmerId);
      }
      setShowCreateModal(false);
      setBanner(`Listing "${created.residueType}" published successfully (#${created.id}).`);
      if (created?.farmerId) {
        const data = await fetchFarmerWorkspace(created.farmerId);
        setListings(data.listings);
        setRequests(data.requests);
        setPayouts(data.payouts);
      }
      return true;
    } catch (err) {
      setError(err.message || 'Failed to publish residue listing.');
      return false;
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteListing = async (listingId, residueType) => {
    setBusyId(`delete-${listingId}`);
    setError('');
    try {
      await deleteResidue(listingId);
      setBanner(`Listing "${residueType}" (#${listingId}) deleted.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to delete listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestDecision = async (requestId, decision) => {
    setError('');
    if (decision === 'accept') {
      const targetReq = requests.find((r) => r.id === requestId);
      const listing = targetReq ? listingById.get(targetReq.residueId) : null;
      if (listing && targetReq) {
        const availableQty = Number(listing.quantity || 0);
        const effectiveMin = getEffectiveMinOrderQuantity(listing);
        const requestedQty = Number(targetReq.requestedQuantity || 0);
        if (String(listing.availability || '').toLowerCase() !== 'available' || availableQty <= 0) {
          setError(`Cannot accept request #${requestId}: listing "${listing.residueType}" is unavailable.`);
          return;
        }
        if (requestedQty + 1e-6 < effectiveMin) {
          setError(
            `Cannot accept request #${requestId}: requested quantity (${formatNumber(requestedQty)} ${listing.unit}) is below the minimum order (${formatNumber(effectiveMin)} ${listing.unit}).`,
          );
          return;
        }
        if (requestedQty > availableQty + 1e-6) {
          setError(
            `Cannot accept request #${requestId}: requested quantity (${formatNumber(requestedQty)} ${listing.unit}) exceeds available stock (${formatNumber(availableQty)} ${listing.unit}).`,
          );
          return;
        }
      }
    }

    setBusyId(`${decision}-${requestId}`);
    try {
      if (decision === 'accept') {
        await acceptPurchaseRequest(requestId);
        setBanner(
          `Request #${requestId} accepted! A transport job is now available for collectors. Listing stock will be deducted once the industry buyer confirms delivery.`,
        );
      } else {
        await rejectPurchaseRequest(requestId);
        setBanner(`Request #${requestId} has been rejected.`);
      }
      await loadData();
    } catch (err) {
      setError(err.message || `Unable to ${decision} request.`);
    } finally {
      setBusyId(null);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'listings', label: 'My Listings', icon: Package, count: listings.length },
    { id: 'requests', label: 'Purchase Requests', icon: ClipboardList, count: stats.pendingRequests },
    { id: 'tracking', label: 'Order & Collection', icon: Truck, count: stats.acceptedRequests },
    { id: 'payouts', label: 'Payout Allocations', icon: IndianRupee, count: payouts.length },
  ];

  const renderRequestRows = (items) => (
    <div className="ag-table-wrap">
      <div className="table-responsive">
        <table className="table ag-table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Residue Listing</th>
              <th>Requested Qty</th>
              <th>Est. Value</th>
              <th>Submitted</th>
              <th>Status</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((req) => {
              const listing = listingById.get(req.residueId);
              const estValue = listing
                ? Number(req.requestedQuantity || 0) * Number(listing.pricePerUnit || 0)
                : null;
              const isPending = req.status === 'PENDING';
              return (
                <tr key={req.id}>
                  <td>
                    <div className="fw-bold">#{req.id}</div>
                    <div className="small text-secondary">Industry #{req.industryId}</div>
                  </td>
                  <td>
                    <div className="fw-bold">
                      {listing ? listing.residueType : `Listing #${req.residueId}`}
                    </div>
                    {listing && (
                      <div className="small text-secondary">
                        {listing.location} · Min: {formatNumber(getEffectiveMinOrderQuantity(listing))}{' '}
                        {listing.unit} · Stock: {formatNumber(listing.quantity)} {listing.unit}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>{formatNumber(req.requestedQuantity)}</strong>{' '}
                    {listing?.unit || 'units'}
                  </td>
                  <td>{estValue !== null ? formatCurrency(estValue) : '—'}</td>
                  <td className="small text-secondary">{formatDateTime(req.requestDate)}</td>
                  <td>
                    <StatusBadge status={req.status} />
                  </td>
                  <td className="text-end">
                    {isPending ? (
                      <div className="d-inline-flex gap-2">
                        <button
                          type="button"
                          className="ag-btn-primary py-1 px-3"
                          style={{ fontSize: 12.5 }}
                          disabled={busyId !== null}
                          onClick={() => handleRequestDecision(req.id, 'accept')}
                        >
                          <Check size={14} />
                          {busyId === `accept-${req.id}` ? 'Accepting...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          className="ag-btn-danger-soft py-1 px-3"
                          style={{ fontSize: 12.5 }}
                          disabled={busyId !== null}
                          onClick={() => handleRequestDecision(req.id, 'reject')}
                        >
                          <X size={14} />
                          {busyId === `reject-${req.id}` ? 'Rejecting...' : 'Reject'}
                        </button>
                      </div>
                    ) : (
                      <span className="small text-secondary">Processed</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      title="Farmer Marketplace Studio"
      subtitle="Publish crop residues, review buyer requests, and manage approved dispatches."
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={user?.id ? loadData : null}
      isRefreshing={isLoading}
      headerAction={
        <button
          type="button"
          className="ag-btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={16} /> New Residue Listing
        </button>
      }
    >
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {banner && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center gap-2">
          <span>{banner}</span>
          <button
            type="button"
            className="btn-close btn-sm"
            aria-label="Dismiss"
            onClick={() => setBanner('')}
          />
        </div>
      )}

      {isLoading && listings.length === 0 && requests.length === 0 ? (
        <DashboardLoadingSkeleton cards={3} />
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="d-flex flex-column gap-4">
              <div className="row g-3">
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    icon={Sprout}
                    label="Active Listings"
                    value={stats.activeListings}
                    subtitle={`${listings.length} total published`}
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    icon={Package}
                    label="Listed Volume"
                    value={formatNumber(stats.totalVolume)}
                    subtitle="Combined units across listings"
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    icon={ClipboardList}
                    label="Pending Requests"
                    value={stats.pendingRequests}
                    subtitle="Awaiting your decision"
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    icon={Truck}
                    label="Accepted Orders"
                    value={stats.acceptedRequests}
                    subtitle="Sent to transport queue"
                  />
                </div>
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Pending Buyer Requests</h2>
                  {requests.length > 0 && (
                    <button
                      type="button"
                      className="ag-btn-ghost py-1 px-2"
                      onClick={() => setActiveTab('requests')}
                    >
                      View all requests
                    </button>
                  )}
                </div>

                {requests.filter((r) => r.status === 'PENDING').length > 0 ? (
                  renderRequestRows(requests.filter((r) => r.status === 'PENDING'))
                ) : (
                  <EmptyState
                    icon={ClipboardList}
                    title="No pending requests right now"
                    description="When an industry buyer requests your residue stock, you can accept or reject their offer here."
                  />
                )}
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0">Your Recent Listings</h2>
                  {listings.length > 0 && (
                    <button
                      type="button"
                      className="ag-btn-ghost py-1 px-2"
                      onClick={() => setActiveTab('listings')}
                    >
                      Manage all ({listings.length})
                    </button>
                  )}
                </div>

                {listings.length > 0 ? (
                  <div className="row g-3">
                    {listings.slice(0, 3).map((item) => (
                      <div className="col-md-6 col-xl-4" key={item.id}>
                        <ResidueCard
                          listing={item}
                          actions={
                            <button
                              type="button"
                              className="ag-btn-danger-soft"
                              disabled={busyId === `delete-${item.id}`}
                              onClick={() => handleDeleteListing(item.id, item.residueType)}
                            >
                              <Trash2 size={14} />
                              {busyId === `delete-${item.id}` ? 'Deleting...' : 'Delete'}
                            </button>
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Sprout}
                    title="Publish your first residue listing"
                    description="Add rice straw, wheat straw, sugarcane bagasse, or coconut residue so regional industries can request supply."
                    action={
                      <button
                        type="button"
                        className="ag-btn-primary"
                        onClick={() => setShowCreateModal(true)}
                      >
                        <Plus size={16} /> Publish Residue Listing
                      </button>
                    }
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === 'listings' && (
            <div className="d-flex flex-column gap-3">
              <div
                className="ag-card p-3 d-flex align-items-center gap-2"
                style={{ background: '#fbfcf8', fontSize: 13, color: '#506354' }}
              >
                <Info size={16} style={{ color: '#4f7536', flexShrink: 0 }} />
                <span>
                  Listings can be created or deleted. Stock quantities update automatically when the
                  industry buyer confirms delivery. (Direct listing editing is not supported by
                  the current backend API.)
                </span>
              </div>

              {listings.length > 0 ? (
                <div className="row g-4">
                  {listings.map((item) => (
                    <div className="col-md-6 col-xl-4" key={item.id}>
                      <ResidueCard
                        listing={item}
                        actions={
                          <button
                            type="button"
                            className="ag-btn-danger-soft"
                            disabled={busyId === `delete-${item.id}`}
                            onClick={() => handleDeleteListing(item.id, item.residueType)}
                          >
                            <Trash2 size={14} />
                            {busyId === `delete-${item.id}` ? 'Deleting...' : 'Delete'}
                          </button>
                        }
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Package}
                  title="No residue listings found"
                  description="Publish available crop residue to start receiving purchase requests from industries."
                  action={
                    <button
                      type="button"
                      className="ag-btn-primary"
                      onClick={() => setShowCreateModal(true)}
                    >
                      <Plus size={16} /> New Residue Listing
                    </button>
                  }
                />
              )}
            </div>
          )}

          {activeTab === 'requests' && (
            <div>
              {requests.length > 0 ? (
                renderRequestRows(requests)
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No purchase requests yet"
                  description="Incoming industry purchase requests for your residue listings will appear here."
                />
              )}
            </div>
          )}

          {activeTab === 'tracking' && (
            <div className="d-flex flex-column gap-3">
              <div
                className="ag-card p-3 d-flex align-items-start gap-2"
                style={{ background: '#f7faef', borderColor: '#d5e2c6', fontSize: 13.5, color: '#506354' }}
              >
                <Info size={18} className="mt-1 flex-shrink-0" style={{ color: '#4f7536' }} />
                <div>
                  <strong style={{ color: '#183524' }}>Transport Dispatch Visibility:</strong>{' '}
                  Every purchase request you accept generates a transport job for collectors, and
                  listing stock is deducted automatically once the industry buyer confirms delivery.
                  Live transit stage updates (<code>ASSIGNED</code>,{' '}
                  <code>IN_TRANSIT</code>, <code>COMPLETED</code>) are exposed by the backend only to{' '}
                  <code>COLLECTOR</code> and <code>INDUSTRY</code> accounts.
                </div>
              </div>

              {requests.filter((r) => r.status === 'ACCEPTED').length > 0 ? (
                renderRequestRows(requests.filter((r) => r.status === 'ACCEPTED'))
              ) : (
                <EmptyState
                  icon={Truck}
                  title="No accepted orders yet"
                  description="Once you accept a purchase request, it appears here as dispatched to the collector queue."
                />
              )}
            </div>
          )}

          {activeTab === 'payouts' && (
            <div className="d-flex flex-column gap-3">
              <div
                className="ag-card p-3 d-flex align-items-start gap-2"
                style={{ background: '#f7faef', borderColor: '#d5e2c6', fontSize: 13.5, color: '#506354' }}
              >
                <Info size={18} className="mt-1 flex-shrink-0" style={{ color: '#4f7536' }} />
                <div>
                  <strong style={{ color: '#183524' }}>Farmer Payout Allocation Tracking:</strong>{' '}
                  Once an industry buyer completes payment, your residue proceeds are
                  recorded as <code>PENDING</code> ({formatCurrency(stats.pendingPayoutTotal)}).
                  After the buyer confirms delivery, they transition to <code>ELIGIBLE</code> (
                  {formatCurrency(stats.eligiblePayoutTotal)}). Payout records are tracked in MySQL
                  for settlement visibility; no automatic bank transfer or escrow is executed.
                </div>
              </div>

              {payouts.length > 0 ? (
                <div className="ag-table-wrap">
                  <div className="table-responsive">
                    <table className="table ag-table">
                      <thead>
                        <tr>
                          <th>Allocation</th>
                          <th>Order &amp; Job</th>
                          <th>Residue Listing</th>
                          <th>Allocated Amount</th>
                          <th>Buyer Payment</th>
                          <th>Delivery Status</th>
                          <th className="text-end">Payout Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payouts.map((alloc) => (
                          <tr key={alloc.id}>
                            <td className="fw-bold">#{alloc.id}</td>
                            <td>
                              <div className="fw-bold">Order #{alloc.purchaseRequestId}</div>
                              <div className="small text-secondary">
                                Job #{alloc.transportJobId}
                              </div>
                            </td>
                            <td>
                              <div className="fw-semibold">
                                {alloc.residueType || 'Agricultural Residue'}
                              </div>
                              {alloc.requestedQuantity != null && (
                                <div className="small text-secondary">
                                  {formatNumber(alloc.requestedQuantity)} {alloc.unit || 'units'}
                                </div>
                              )}
                            </td>
                            <td className="fw-bold">{formatCurrency(alloc.amountInr)}</td>
                            <td>
                              <StatusBadge status={alloc.paymentStatus || 'PAID'} />
                            </td>
                            <td className="small text-secondary">
                              {alloc.industryConfirmation === 'CONFIRMED'
                                ? 'Delivery Confirmed'
                                : alloc.transportStatus || 'IN_PROGRESS'}
                            </td>
                            <td className="text-end">
                              <StatusBadge
                                status={alloc.status}
                                labelOverride={
                                  alloc.status === 'PENDING' ? 'Payout Pending' : undefined
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={IndianRupee}
                  title="No payout allocations yet"
                  description="Payout records appear here once an industry buyer completes Razorpay payment for one of your accepted purchase requests."
                />
              )}
            </div>
          )}
        </>
      )}

      <CreateResidueModal
        show={showCreateModal}
        onHide={() => setShowCreateModal(false)}
        onCreate={handleCreateResidue}
        isSubmitting={isCreating}
        defaultLocation={user?.location || ''}
      />
    </DashboardLayout>
  );
}

export default FarmerDashboard;
