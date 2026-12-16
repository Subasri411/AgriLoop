import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Info,
  PackageSearch,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import {
  getAllResidues,
  getAvailableResidues,
  getResidueById,
} from '../api/residueApi';
import { createPurchaseRequest, getIndustryRequests } from '../api/requestApi';
import {
  confirmIndustryDelivery,
  getIndustryJobs,
  getTransportJobById,
} from '../api/transportApi';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
} from '../utils/roleUtils';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardLoadingSkeleton from '../components/common/DashboardLoadingSkeleton';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import TransportProgressStepper from '../components/common/TransportProgressStepper';
import ResidueCard from '../components/marketplace/ResidueCard';
import ResidueDetailModal from '../components/marketplace/ResidueDetailModal';

const QUICK_CATEGORIES = [
  'All',
  'Rice Straw',
  'Wheat Straw',
  'Sugarcane Bagasse',
  'Coconut Residue',
];

function isJobReadyToConfirm(job) {
  if (!job) return false;
  const status = String(job.status || '').toUpperCase();
  const delivery = String(job.deliveryStatus || '').toUpperCase();
  const confirmation = String(job.industryConfirmation || '').toUpperCase();
  return (
    status === 'DELIVERED_PENDING_CONFIRMATION' ||
    (delivery === 'DELIVERED' && confirmation !== 'CONFIRMED' && status !== 'COMPLETED')
  );
}

function isJobConfirmed(job) {
  if (!job) return false;
  return (
    String(job.status || '').toUpperCase() === 'COMPLETED' ||
    String(job.industryConfirmation || '').toUpperCase() === 'CONFIRMED'
  );
}

async function fetchIndustryWorkspace(industryId) {
  const [avail, all, myRequests, myJobs] = await Promise.all([
    getAvailableResidues(),
    getAllResidues(),
    industryId ? getIndustryRequests(industryId) : Promise.resolve([]),
    industryId ? getIndustryJobs(industryId) : Promise.resolve([]),
  ]);
  return {
    available: Array.isArray(avail) ? avail : [],
    all: Array.isArray(all) ? all : [],
    requests: Array.isArray(myRequests) ? myRequests : [],
    jobs: Array.isArray(myJobs) ? myJobs : [],
  };
}

function IndustryDashboard() {
  const { user, captureUserId } = useAuth();
  const userId = user?.id ?? null;
  const [activeTab, setActiveTab] = useState('marketplace');

  const [availableListings, setAvailableListings] = useState([]);
  const [allListings, setAllListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Filters
  const [typeFilter, setTypeFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minQtyFilter, setMinQtyFilter] = useState('');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');
  const [showUnavailable, setShowUnavailable] = useState(false);

  // Modals & request state
  const [selectedListing, setSelectedListing] = useState(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestStatusFilter, setRequestStatusFilter] = useState('ALL');

  // Optional single-job lookup & confirmation busy ID
  const [jobIdInput, setJobIdInput] = useState('');
  const [lookedUpJob, setLookedUpJob] = useState(null);
  const [isLookingUpJob, setIsLookingUpJob] = useState(false);
  const [confirmingJobId, setConfirmingJobId] = useState(null);

  const loadMarketplace = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchIndustryWorkspace(userId);
      setAvailableListings(data.available);
      setAllListings(data.all);
      if (userId) {
        setRequests(data.requests);
        setJobs(data.jobs);
      }
    } catch (err) {
      setError(err.message || 'Unable to load marketplace data.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    fetchIndustryWorkspace(userId)
      .then((data) => {
        if (!active) return;
        setAvailableListings(data.available);
        setAllListings(data.all);
        if (userId) {
          setRequests(data.requests);
          setJobs(data.jobs);
        }
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load marketplace data.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const listingMap = useMemo(() => {
    const map = new Map();
    allListings.forEach((item) => map.set(item.id, item));
    return map;
  }, [allListings]);

  const requestMap = useMemo(() => {
    const map = new Map();
    requests.forEach((item) => map.set(item.id, item));
    return map;
  }, [requests]);

  const jobByRequestId = useMemo(() => {
    const map = new Map();
    jobs.forEach((job) => {
      if (job.purchaseRequestId != null) {
        map.set(job.purchaseRequestId, job);
      }
    });
    return map;
  }, [jobs]);

  const deliveredPendingJobs = useMemo(
    () => jobs.filter((job) => isJobReadyToConfirm(job)),
    [jobs],
  );

  const filteredListings = useMemo(() => {
    const base = showUnavailable ? allListings : availableListings;
    return base.filter((item) => {
      if (
        typeFilter.trim() &&
        !String(item.residueType || '')
          .toLowerCase()
          .includes(typeFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        locationFilter.trim() &&
        !String(item.location || '')
          .toLowerCase()
          .includes(locationFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (minQtyFilter !== '' && Number(item.quantity) < Number(minQtyFilter)) {
        return false;
      }
      if (maxPriceFilter !== '' && Number(item.pricePerUnit) > Number(maxPriceFilter)) {
        return false;
      }
      return true;
    });
  }, [
    showUnavailable,
    allListings,
    availableListings,
    typeFilter,
    locationFilter,
    minQtyFilter,
    maxPriceFilter,
  ]);

  const filteredRequests = useMemo(() => {
    if (requestStatusFilter === 'ALL') return requests;
    return requests.filter((r) => r.status === requestStatusFilter);
  }, [requests, requestStatusFilter]);

  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const accepted = requests.filter((r) => r.status === 'ACCEPTED').length;
    return {
      availableCount: availableListings.length,
      totalRequests: requests.length,
      pending,
      accepted,
    };
  }, [availableListings.length, requests]);

  const handleInspectListing = async (listing) => {
    setSelectedListing(listing);
    try {
      const fresh = await getResidueById(listing.id);
      if (fresh) setSelectedListing(fresh);
    } catch {
      // Keep snapshot if single fetch fails
    }
  };

  const handleSubmitRequest = async ({ residueId, requestedQuantity }) => {
    setIsSubmittingRequest(true);
    setError('');
    try {
      const created = await createPurchaseRequest({ residueId, requestedQuantity });
      if (created?.industryId) {
        captureUserId(created.industryId);
      }
      setSelectedListing(null);
      setBanner(
        `Purchase request #${created.id} submitted (${formatNumber(created.requestedQuantity)} units).`,
      );
      if (created?.industryId) {
        const [myRequests, myJobs] = await Promise.all([
          getIndustryRequests(created.industryId),
          getIndustryJobs(created.industryId),
        ]);
        setRequests(Array.isArray(myRequests) ? myRequests : []);
        setJobs(Array.isArray(myJobs) ? myJobs : []);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit purchase request.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleLookupJob = async (e, explicitId = null) => {
    if (e) e.preventDefault();
    const targetId = Number(explicitId ?? jobIdInput.trim());
    if (!targetId || targetId <= 0) {
      setError('Please enter a valid numeric Transport Job ID.');
      return;
    }

    setIsLookingUpJob(true);
    setError('');
    try {
      const job = await getTransportJobById(targetId);
      setLookedUpJob(job);
      setJobIdInput(String(job.id));
    } catch (err) {
      setLookedUpJob(null);
      setError(err.message || `Unable to retrieve transport job #${targetId}.`);
    } finally {
      setIsLookingUpJob(false);
    }
  };

  const handleConfirmDelivery = async (jobId) => {
    if (!user?.id) {
      setError('Account ID is required to confirm delivery.');
      return;
    }
    setConfirmingJobId(jobId);
    setError('');
    try {
      const updated = await confirmIndustryDelivery(jobId, user.id);
      setJobs((prev) =>
        prev.some((j) => j.id === updated.id)
          ? prev.map((j) => (j.id === updated.id ? updated : j))
          : [...prev, updated],
      );
      if (lookedUpJob?.id === updated.id) {
        setLookedUpJob(updated);
      }
      setBanner(`Delivery Confirmed for Transport Job #${updated.id} (Order #${updated.purchaseRequestId}).`);
      await loadMarketplace();
    } catch (err) {
      setError(err.message || 'Unable to confirm delivery.');
    } finally {
      setConfirmingJobId(null);
    }
  };

  const resetFilters = () => {
    setTypeFilter('');
    setLocationFilter('');
    setMinQtyFilter('');
    setMaxPriceFilter('');
    setShowUnavailable(false);
  };

  const tabs = [
    {
      id: 'marketplace',
      label: 'Browse Residues',
      icon: PackageSearch,
      count: availableListings.length,
    },
    {
      id: 'requests',
      label: 'My Purchase Requests',
      icon: ClipboardList,
      count: requests.length,
    },
    {
      id: 'deliveries',
      label: 'Track & Confirm Delivery',
      icon: Truck,
      count: deliveredPendingJobs.length > 0 ? deliveredPendingJobs.length : jobs.length,
    },
  ];

  const renderDeliveryCell = (job) => {
    if (!job) {
      return <span className="small text-secondary">Awaiting dispatch</span>;
    }
    if (isJobConfirmed(job)) {
      return <StatusBadge status="COMPLETED" labelOverride="Delivery Confirmed" />;
    }
    if (isJobReadyToConfirm(job)) {
      return (
        <div className="d-inline-flex flex-wrap align-items-center justify-content-end gap-2">
          <StatusBadge status="DELIVERED" labelOverride="Delivered" />
          <button
            type="button"
            className="ag-btn-primary py-1 px-3"
            style={{ fontSize: 12.5 }}
            disabled={confirmingJobId !== null}
            onClick={() => handleConfirmDelivery(job.id)}
          >
            <CheckCircle2 size={14} />
            {confirmingJobId === job.id ? 'Confirming...' : 'Confirm Delivery'}
          </button>
        </div>
      );
    }
    return <StatusBadge status={job.status} />;
  };

  return (
    <DashboardLayout
      title="Industry Procurement Hub"
      subtitle="Source available agricultural residues, submit purchase offers, and confirm deliveries."
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={loadMarketplace}
      isRefreshing={isLoading}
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

      {/* Prominent Delivery Confirmation Alert Banner across all tabs */}
      {deliveredPendingJobs.length > 0 && (
        <div
          className="ag-card p-3 p-md-4 mb-4"
          style={{ background: '#f5faec', borderColor: '#b7d49c' }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <Truck size={18} style={{ color: '#244c34' }} />
              <h2 className="h6 fw-bold mb-0" style={{ color: '#183524' }}>
                Delivered Orders Awaiting Your Confirmation ({deliveredPendingJobs.length})
              </h2>
            </div>
            <button
              type="button"
              className="ag-btn-ghost py-1 px-2"
              onClick={() => setActiveTab('deliveries')}
            >
              View all deliveries
            </button>
          </div>

          <div className="d-flex flex-column gap-2">
            {deliveredPendingJobs.map((job) => {
              const req = requestMap.get(job.purchaseRequestId);
              const listing = req ? listingMap.get(req.residueId) : null;
              return (
                <div
                  key={job.id}
                  className="bg-white rounded-3 border p-3 d-flex flex-wrap align-items-center justify-content-between gap-3"
                >
                  <div>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="ag-tag">Order #{job.purchaseRequestId}</span>
                      <span className="small text-secondary fw-semibold">Job #{job.id}</span>
                      <StatusBadge status="DELIVERED" labelOverride="Delivered" />
                    </div>
                    <div className="fw-bold mt-1" style={{ color: '#183524' }}>
                      {listing ? listing.residueType : req ? `Listing #${req.residueId}` : 'Shipment'}
                      {req && (
                        <span className="fw-normal text-secondary ms-2 small">
                          ({formatNumber(req.requestedQuantity)} {listing?.unit || 'units'})
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="ag-btn-primary py-2 px-3"
                    disabled={confirmingJobId !== null}
                    onClick={() => handleConfirmDelivery(job.id)}
                  >
                    <CheckCircle2 size={15} />
                    {confirmingJobId === job.id ? 'Confirming...' : 'Confirm Delivery'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Summary */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={PackageSearch}
            label="Available Listings"
            value={stats.availableCount}
            subtitle="Ready for purchase requests"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={ShoppingBag}
            label="Total Requests"
            value={stats.totalRequests}
            subtitle="Submitted from your account"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={ClipboardList}
            label="Pending Approval"
            value={stats.pending}
            subtitle="Awaiting farmer review"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={Truck}
            label="Delivered & Ready"
            value={deliveredPendingJobs.length}
            subtitle={`${stats.accepted} accepted orders total`}
          />
        </div>
      </div>

      {isLoading && allListings.length === 0 ? (
        <DashboardLoadingSkeleton cards={3} />
      ) : (
        <>
          {activeTab === 'marketplace' && (
            <div className="d-flex flex-column gap-4">
              <div className="ag-card p-3 p-md-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <div className="d-flex align-items-center gap-2 fw-bold">
                    <SlidersHorizontal size={17} style={{ color: '#4f7536' }} />
                    Search &amp; Filter Marketplace
                  </div>
                  <button type="button" className="ag-btn-ghost py-1 px-2" onClick={resetFilters}>
                    Clear filters
                  </button>
                </div>

                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="ag-label" htmlFor="filterType">
                      Residue Type
                    </label>
                    <div className="position-relative">
                      <Search
                        size={15}
                        style={{
                          position: 'absolute',
                          left: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#6d7d70',
                        }}
                      />
                      <input
                        id="filterType"
                        type="text"
                        className="ag-input"
                        style={{ paddingLeft: 36 }}
                        placeholder="Rice Straw, Wheat Straw..."
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="col-md-3">
                    <label className="ag-label" htmlFor="filterLocation">
                      Location
                    </label>
                    <input
                      id="filterLocation"
                      type="text"
                      className="ag-input"
                      placeholder="City or district..."
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                    />
                  </div>

                  <div className="col-sm-6 col-md-2">
                    <label className="ag-label" htmlFor="filterMinQty">
                      Min Quantity
                    </label>
                    <input
                      id="filterMinQty"
                      type="number"
                      min="0"
                      step="any"
                      className="ag-input"
                      placeholder="e.g. 5"
                      value={minQtyFilter}
                      onChange={(e) => setMinQtyFilter(e.target.value)}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label className="ag-label" htmlFor="filterMaxPrice">
                      Max Price / Unit (INR)
                    </label>
                    <input
                      id="filterMaxPrice"
                      type="number"
                      min="0"
                      step="any"
                      className="ag-input"
                      placeholder="e.g. 3000"
                      value={maxPriceFilter}
                      onChange={(e) => setMaxPriceFilter(e.target.value)}
                    />
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3 pt-3 border-top">
                  <div className="d-flex flex-wrap gap-2">
                    {QUICK_CATEGORIES.map((cat) => {
                      const active =
                        (cat === 'All' && !typeFilter) ||
                        typeFilter.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={active ? 'ag-btn-primary py-1 px-3' : 'ag-btn-light py-1 px-3'}
                          style={{ fontSize: 12.5, borderRadius: 999 }}
                          onClick={() => setTypeFilter(cat === 'All' ? '' : cat)}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  <label className="d-inline-flex align-items-center gap-2 small fw-semibold" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={showUnavailable}
                      onChange={(e) => setShowUnavailable(e.target.checked)}
                    />
                    Include unavailable listings
                  </label>
                </div>
              </div>

              {filteredListings.length > 0 ? (
                <div className="row g-4">
                  {filteredListings.map((item) => {
                    const isAvailable =
                      String(item.availability || '').toLowerCase() === 'available' &&
                      Number(item.quantity) > 0;
                    return (
                      <div className="col-md-6 col-xl-4" key={item.id}>
                        <ResidueCard
                          listing={item}
                          actions={
                            <button
                              type="button"
                              className={isAvailable ? 'ag-btn-primary py-2 px-3' : 'ag-btn-light py-2 px-3'}
                              onClick={() => handleInspectListing(item)}
                            >
                              {isAvailable ? 'View & Request' : 'View Details'}
                            </button>
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={PackageSearch}
                  title="No matching residues found"
                  description="Try clearing your search filters or check back as farmers publish new post-harvest inventory."
                  action={
                    <button type="button" className="ag-btn-light" onClick={resetFilters}>
                      Reset filters
                    </button>
                  }
                />
              )}
            </div>
          )}

          {activeTab === 'requests' && (
            <div className="d-flex flex-column gap-3">
              <div className="d-flex flex-wrap gap-2">
                {['ALL', 'PENDING', 'ACCEPTED', 'REJECTED'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={
                      requestStatusFilter === status
                        ? 'ag-btn-primary py-1 px-3'
                        : 'ag-btn-light py-1 px-3'
                    }
                    style={{ fontSize: 12.5, borderRadius: 999 }}
                    onClick={() => setRequestStatusFilter(status)}
                  >
                    {status === 'ALL' ? 'All Requests' : status}
                  </button>
                ))}
              </div>

              {filteredRequests.length > 0 ? (
                <div className="ag-table-wrap">
                  <div className="table-responsive">
                    <table className="table ag-table">
                      <thead>
                        <tr>
                          <th>Request ID</th>
                          <th>Material &amp; Location</th>
                          <th>Requested Qty</th>
                          <th>Est. Total</th>
                          <th>Date</th>
                          <th>Order Status</th>
                          <th className="text-end">Delivery &amp; Confirmation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRequests.map((req) => {
                          const listing = listingMap.get(req.residueId);
                          const job = jobByRequestId.get(req.id);
                          const estTotal = listing
                            ? Number(req.requestedQuantity) * Number(listing.pricePerUnit)
                            : null;
                          return (
                            <tr key={req.id}>
                              <td>
                                <div className="fw-bold">#{req.id}</div>
                                <div className="small text-secondary">Farmer #{req.farmerId}</div>
                              </td>
                              <td>
                                <div className="fw-bold">
                                  {listing ? listing.residueType : `Listing #${req.residueId}`}
                                </div>
                                {listing && (
                                  <div className="small text-secondary">{listing.location}</div>
                                )}
                              </td>
                              <td>
                                <strong>{formatNumber(req.requestedQuantity)}</strong>{' '}
                                {listing?.unit || 'units'}
                              </td>
                              <td>{estTotal !== null ? formatCurrency(estTotal) : '—'}</td>
                              <td className="small text-secondary">{formatDateTime(req.requestDate)}</td>
                              <td>
                                <StatusBadge status={req.status} />
                              </td>
                              <td className="text-end">
                                {req.status === 'ACCEPTED' ? (
                                  renderDeliveryCell(job)
                                ) : (
                                  <span className="small text-secondary">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No purchase requests found"
                  description="Browse available residues and submit a purchase request to begin procuring materials."
                  action={
                    <button
                      type="button"
                      className="ag-btn-primary"
                      onClick={() => setActiveTab('marketplace')}
                    >
                      Browse Residues
                    </button>
                  }
                />
              )}
            </div>
          )}

          {activeTab === 'deliveries' && (
            <div className="d-flex flex-column gap-4">
              {jobs.length > 0 ? (
                <div className="d-flex flex-column gap-3">
                  {jobs.map((job) => {
                    const req = requestMap.get(job.purchaseRequestId);
                    const listing = req ? listingMap.get(req.residueId) : null;
                    const readyToConfirm = isJobReadyToConfirm(job);
                    const confirmed = isJobConfirmed(job);
                    return (
                      <div className="ag-card p-4" key={job.id}>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="ag-tag">Job #{job.id}</span>
                              <span className="small text-secondary fw-semibold">
                                Purchase Request #{job.purchaseRequestId}
                              </span>
                            </div>
                            <h3 className="h5 fw-bold mb-1">
                              {listing ? listing.residueType : req ? `Listing #${req.residueId}` : 'Order Shipment'}
                              {req && (
                                <span className="fw-normal text-secondary fs-6 ms-2">
                                  · {formatNumber(req.requestedQuantity)} {listing?.unit || 'units'}
                                </span>
                              )}
                            </h3>
                            <div className="small text-secondary">
                              Created: {formatDateTime(job.createdAt)} · Collector:{' '}
                              {job.collectorId ? `#${job.collectorId}` : 'Unassigned'}
                            </div>
                          </div>

                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <StatusBadge
                              status={job.status}
                              labelOverride={
                                confirmed
                                  ? 'Delivery Confirmed'
                                  : readyToConfirm
                                    ? 'Delivered'
                                    : undefined
                              }
                            />
                            {readyToConfirm && (
                              <button
                                type="button"
                                className="ag-btn-primary py-2 px-3"
                                disabled={confirmingJobId !== null}
                                onClick={() => handleConfirmDelivery(job.id)}
                              >
                                <CheckCircle2 size={15} />
                                {confirmingJobId === job.id ? 'Confirming...' : 'Confirm Delivery'}
                              </button>
                            )}
                          </div>
                        </div>

                        <TransportProgressStepper status={job.status} />

                        <div className="d-flex flex-wrap gap-3 mt-3 pt-3 border-top small text-secondary">
                          <span>
                            Pickup: <strong className="text-dark">{job.pickupStatus}</strong>
                          </span>
                          <span>
                            Delivery: <strong className="text-dark">{job.deliveryStatus}</strong>
                          </span>
                          <span>
                            Buyer Confirmation:{' '}
                            <strong className={confirmed ? 'text-success' : 'text-dark'}>
                              {confirmed ? 'Delivery Confirmed' : job.industryConfirmation}
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={Truck}
                  title="No active deliveries yet"
                  description="Once a farmer accepts your purchase request, its transport job appears here automatically so you can track transit and confirm delivery."
                />
              )}

              {/* Optional manual Job ID inspection */}
              <div className="ag-card p-4">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Info size={16} style={{ color: '#4f7536' }} />
                  <h2 className="h6 fw-bold mb-0">Inspect Specific Transport Job by ID</h2>
                </div>
                <form onSubmit={(e) => handleLookupJob(e)} className="d-flex flex-wrap gap-2 align-items-center mt-3">
                  <input
                    type="number"
                    min="1"
                    className="ag-input"
                    style={{ maxWidth: 260 }}
                    placeholder="Enter Transport Job ID (e.g., 1)"
                    value={jobIdInput}
                    onChange={(e) => setJobIdInput(e.target.value)}
                  />
                  <button type="submit" className="ag-btn-light" disabled={isLookingUpJob}>
                    <Search size={15} />
                    {isLookingUpJob ? 'Checking...' : 'Check Job Status'}
                  </button>
                </form>

                {lookedUpJob && (
                  <div className="mt-4 p-4 rounded-3" style={{ background: '#fbfcf8', border: '1px solid #d7e2d3' }}>
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                      <div>
                        <div className="small text-secondary fw-bold text-uppercase">
                          Transport Job #{lookedUpJob.id}
                        </div>
                        <h3 className="h5 fw-bold mt-1 mb-1">
                          Purchase Request #{lookedUpJob.purchaseRequestId}
                        </h3>
                        <div className="small text-secondary">
                          Created: {formatDateTime(lookedUpJob.createdAt)} · Collector:{' '}
                          {lookedUpJob.collectorId ? `#${lookedUpJob.collectorId}` : 'Unassigned'}
                        </div>
                      </div>
                      <StatusBadge
                        status={lookedUpJob.status}
                        labelOverride={
                          isJobConfirmed(lookedUpJob)
                            ? 'Delivery Confirmed'
                            : isJobReadyToConfirm(lookedUpJob)
                              ? 'Delivered'
                              : undefined
                        }
                      />
                    </div>

                    <TransportProgressStepper status={lookedUpJob.status} />

                    {isJobReadyToConfirm(lookedUpJob) && (
                      <div className="mt-3 pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <span className="small fw-semibold" style={{ color: '#244c34' }}>
                          Collector has marked this shipment delivered. Confirm receipt to complete the order.
                        </span>
                        <button
                          type="button"
                          className="ag-btn-primary"
                          disabled={confirmingJobId !== null}
                          onClick={() => handleConfirmDelivery(lookedUpJob.id)}
                        >
                          <CheckCircle2 size={16} />
                          {confirmingJobId === lookedUpJob.id ? 'Confirming...' : 'Confirm Delivery'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <ResidueDetailModal
        listing={selectedListing}
        show={Boolean(selectedListing)}
        onHide={() => setSelectedListing(null)}
        onSubmitRequest={handleSubmitRequest}
        isSubmitting={isSubmittingRequest}
        canRequest
      />
    </DashboardLayout>
  );
}

export default IndustryDashboard;
