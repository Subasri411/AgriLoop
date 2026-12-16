import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  IndianRupee,
  Info,
  Lock,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import {
  acceptTransportJob,
  confirmTransportDelivery,
  confirmTransportPickup,
  getAvailableTransportJobs,
  getCollectorJobs,
} from '../api/transportApi';
import { getCollectorPayouts, getPublicPaymentConfig } from '../api/paymentApi';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/roleUtils';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardLoadingSkeleton from '../components/common/DashboardLoadingSkeleton';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import TransportProgressStepper from '../components/common/TransportProgressStepper';

async function fetchCollectorWorkspace(collectorId) {
  const [avail, assigned, payouts, config] = await Promise.all([
    getAvailableTransportJobs(),
    collectorId ? getCollectorJobs(collectorId) : Promise.resolve([]),
    collectorId ? getCollectorPayouts(collectorId) : Promise.resolve([]),
    getPublicPaymentConfig().catch(() => null),
  ]);
  return {
    available: Array.isArray(avail) ? avail : [],
    assigned: Array.isArray(assigned) ? assigned : [],
    payouts: Array.isArray(payouts) ? payouts : [],
    defaultTransportFeeInr: config?.defaultTransportFeeInr ?? null,
  };
}

function CollectorDashboard() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [activeTab, setActiveTab] = useState('available');
  const [availableJobs, setAvailableJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [defaultTransportFee, setDefaultTransportFee] = useState('');
  const [feeInputs, setFeeInputs] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [busyJobAction, setBusyJobAction] = useState(null);

  const applyWorkspaceData = (data) => {
    setAvailableJobs(data.available);
    setMyJobs(data.assigned);
    setPayouts(data.payouts);
    if (data.defaultTransportFeeInr !== null && data.defaultTransportFeeInr !== undefined) {
      setDefaultTransportFee(String(data.defaultTransportFeeInr));
    }
  };

  const loadJobs = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchCollectorWorkspace(userId);
      applyWorkspaceData(data);
    } catch (err) {
      setError(err.message || 'Unable to load transport jobs.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    fetchCollectorWorkspace(userId)
      .then((data) => {
        if (!active) return;
        applyWorkspaceData(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load transport jobs.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const stats = useMemo(() => {
    const assigned = myJobs.filter((j) => j.status === 'ASSIGNED').length;
    const inTransit = myJobs.filter((j) => j.status === 'IN_TRANSIT').length;
    const awaitingConfirm = myJobs.filter(
      (j) => j.status === 'DELIVERED_PENDING_CONFIRMATION',
    ).length;
    const completed = myJobs.filter((j) => j.status === 'COMPLETED').length;
    const eligiblePayoutTotal = payouts
      .filter((p) => p.status === 'ELIGIBLE')
      .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
    return {
      available: availableJobs.length,
      assigned,
      inTransit,
      awaitingConfirm,
      completed,
      eligiblePayoutTotal,
    };
  }, [availableJobs.length, myJobs, payouts]);

  const handleJobAction = async (jobId, actionType) => {
    if (!user?.id) {
      setError(
        'Collector account ID is required for job updates. Please register/sign in on the original browser or link your Account ID above.',
      );
      return;
    }

    setBusyJobAction(`${actionType}-${jobId}`);
    setError('');
    try {
      if (actionType === 'accept') {
        const feeValue = feeInputs[jobId] ?? defaultTransportFee;
        if (feeValue !== '' && Number(feeValue) <= 0) {
          setError('Transportation fee must be greater than zero.');
          setBusyJobAction(null);
          return;
        }
        const acceptedJob = await acceptTransportJob(jobId, user.id, feeValue);
        setBanner(
          `Transport job #${jobId} accepted with transportation fee ${formatCurrency(acceptedJob?.transportationFee ?? feeValue)}. Awaiting buyer payment before pickup.`,
        );
        setActiveTab('my-jobs');
      } else if (actionType === 'pickup') {
        await confirmTransportPickup(jobId, user.id);
        setBanner(`Pickup confirmed for job #${jobId}. Status is now IN_TRANSIT.`);
      } else if (actionType === 'deliver') {
        await confirmTransportDelivery(jobId, user.id);
        setBanner(
          `Job #${jobId} marked DELIVERED. Awaiting buyer confirmation from the industry for Job #${jobId}.`,
        );
      }
      await loadJobs();
    } catch (err) {
      setError(err.message || 'Unable to update transport job.');
    } finally {
      setBusyJobAction(null);
    }
  };

  const tabs = [
    {
      id: 'available',
      label: 'Available Jobs',
      icon: Truck,
      count: availableJobs.length,
    },
    {
      id: 'my-jobs',
      label: 'My Assigned Jobs',
      icon: ClipboardCheck,
      count: myJobs.length,
    },
    {
      id: 'payouts',
      label: 'Payout Allocations',
      icon: IndianRupee,
      count: payouts.length,
    },
  ];

  return (
    <DashboardLayout
      title="Collector Logistics Console"
      subtitle="Claim transport jobs from approved orders and log pickup through delivery."
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={loadJobs}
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

      {/* KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={Truck}
            label="Available Jobs"
            value={stats.available}
            subtitle="Open in dispatch queue"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={ClipboardCheck}
            label="Ready for Pickup"
            value={stats.assigned}
            subtitle="Assigned to you"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={PackageCheck}
            label="In Transit"
            value={stats.inTransit}
            subtitle="Currently on route"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon={CheckCircle2}
            label="Completed"
            value={stats.completed}
            subtitle={`${stats.awaitingConfirm} awaiting buyer confirm`}
          />
        </div>
      </div>

      <div
        className="ag-card p-3 mb-4 d-flex align-items-start gap-2"
        style={{ background: '#fbfcf8', fontSize: 13, color: '#506354' }}
      >
        <Info size={16} className="mt-1 flex-shrink-0" style={{ color: '#4f7536' }} />
        <span>
          Transport jobs reference their source <strong>Purchase Request ID</strong> and workflow
          milestones (<code>AVAILABLE</code> → <code>ASSIGNED</code> → <code>IN_TRANSIT</code> →{' '}
          <code>DELIVERED_PENDING_CONFIRMATION</code> → <code>COMPLETED</code>). Share the Job ID
          with the industry buyer so they can confirm final delivery.
        </span>
      </div>

      {isLoading && availableJobs.length === 0 && myJobs.length === 0 ? (
        <DashboardLoadingSkeleton cards={3} />
      ) : (
        <>
          {activeTab === 'available' && (
            <div>
              {availableJobs.length > 0 ? (
                <div className="row g-3">
                  {availableJobs.map((job) => {
                    const currentFee = feeInputs[job.id] ?? defaultTransportFee;
                    return (
                      <div className="col-md-6 col-xl-4" key={job.id}>
                        <div className="ag-card p-4 h-100 d-flex flex-column justify-content-between">
                          <div>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span className="ag-tag">Job #{job.id}</span>
                              <StatusBadge status={job.status} />
                            </div>
                            <h3 className="h5 fw-bold mt-2 mb-1">
                              Purchase Request #{job.purchaseRequestId}
                            </h3>
                            <p className="small text-secondary mb-3">
                              Created: {formatDateTime(job.createdAt)}
                            </p>

                            <div className="mb-3">
                              <label className="ag-label" htmlFor={`fee-${job.id}`}>
                                Transportation Fee (INR)
                              </label>
                              <input
                                id={`fee-${job.id}`}
                                type="number"
                                min="1"
                                step="any"
                                className="ag-input"
                                value={currentFee}
                                placeholder="Enter fee in INR"
                                onChange={(e) =>
                                  setFeeInputs((prev) => ({
                                    ...prev,
                                    [job.id]: e.target.value,
                                  }))
                                }
                              />
                            </div>
                          </div>

                          <div className="pt-3 border-top d-flex align-items-center justify-content-between gap-2">
                            <span className="small text-secondary">
                              Pickup: {job.pickupStatus}
                            </span>
                            <button
                              type="button"
                              className="ag-btn-primary py-2 px-3"
                              disabled={busyJobAction !== null || !user?.id}
                              onClick={() => handleJobAction(job.id, 'accept')}
                            >
                              {busyJobAction === `accept-${job.id}` ? 'Accepting...' : 'Accept Job'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={Truck}
                  title="No available transport jobs right now"
                  description="New transport jobs appear automatically whenever a farmer accepts an industry purchase request."
                />
              )}
            </div>
          )}

          {activeTab === 'my-jobs' && (
            <div>
              {myJobs.length > 0 ? (
                <div className="d-flex flex-column gap-3">
                  {myJobs.map((job) => {
                    const isPaid = String(job.paymentStatus || '').toUpperCase() === 'PAID';
                    const paymentBadgeStatus = String(job.paymentStatus || 'PENDING').toUpperCase();
                    return (
                      <div className="ag-card p-4" key={job.id}>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="ag-tag">Job #{job.id}</span>
                              <span className="small text-secondary fw-semibold">
                                Purchase Request #{job.purchaseRequestId}
                              </span>
                              <StatusBadge
                                status={paymentBadgeStatus}
                                labelOverride={
                                  paymentBadgeStatus === 'PENDING' ? 'Payment Pending' : undefined
                                }
                              />
                            </div>
                            <div className="small text-secondary">
                              Created: {formatDateTime(job.createdAt)}
                              {job.transportationFee != null && (
                                <>
                                  {' '}
                                  · Transportation Fee:{' '}
                                  <strong className="text-dark">
                                    {formatCurrency(job.transportationFee)}
                                  </strong>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <StatusBadge status={job.status} />
                            {job.status === 'ASSIGNED' && (
                              <button
                                type="button"
                                className="ag-btn-primary py-2 px-3"
                                style={{ fontSize: 13 }}
                                disabled={busyJobAction !== null || !isPaid}
                                title={
                                  !isPaid
                                    ? 'Buyer payment must be verified before pickup can proceed'
                                    : undefined
                                }
                                onClick={() => handleJobAction(job.id, 'pickup')}
                              >
                                {!isPaid && <Lock size={13} />}
                                {busyJobAction === `pickup-${job.id}`
                                  ? 'Updating...'
                                  : isPaid
                                    ? 'Confirm Pickup'
                                    : 'Awaiting Buyer Payment'}
                              </button>
                            )}

                            {job.status === 'IN_TRANSIT' && (
                              <button
                                type="button"
                                className="ag-btn-primary py-2 px-3"
                                style={{ fontSize: 13 }}
                                disabled={busyJobAction !== null}
                                onClick={() => handleJobAction(job.id, 'deliver')}
                              >
                                {busyJobAction === `deliver-${job.id}`
                                  ? 'Updating...'
                                  : 'Mark Delivered'}
                              </button>
                            )}

                            {job.status === 'DELIVERED_PENDING_CONFIRMATION' && (
                              <span className="small text-secondary fw-semibold">
                                Waiting on buyer confirmation
                              </span>
                            )}

                            {job.status === 'COMPLETED' && (
                              <span className="small fw-bold" style={{ color: '#1e6b3a' }}>
                                Confirmed &amp; Completed
                              </span>
                            )}
                          </div>
                        </div>

                        {job.status === 'ASSIGNED' && !isPaid && (
                          <div className="alert alert-warning py-2 px-3 small mb-3 d-flex align-items-center gap-2">
                            <Lock size={14} />
                            <span>
                              Pickup is locked until the industry buyer completes payment
                              verification for Order #{job.purchaseRequestId}.
                            </span>
                          </div>
                        )}

                        <TransportProgressStepper status={job.status} />

                        <div className="d-flex flex-wrap gap-3 mt-3 pt-3 border-top small text-secondary">
                          <span>
                            Pickup: <strong className="text-dark">{job.pickupStatus}</strong>
                          </span>
                          <span>
                            Delivery: <strong className="text-dark">{job.deliveryStatus}</strong>
                          </span>
                          <span>
                            Industry Confirmation:{' '}
                            <strong className="text-dark">{job.industryConfirmation}</strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title="No assigned jobs yet"
                  description="Accept an open job from the Available Jobs tab to begin pickup and delivery tracking."
                  action={
                    <button
                      type="button"
                      className="ag-btn-primary"
                      onClick={() => setActiveTab('available')}
                    >
                      View Available Jobs
                    </button>
                  }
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
                  <strong style={{ color: '#183524' }}>Collector Payout Allocation Tracking:</strong>{' '}
                  Once an industry buyer completes payment, your transportation fee
                  allocation is recorded as <code>PENDING</code>. After the buyer confirms final
                  delivery, it becomes <code>ELIGIBLE</code> for settlement tracking. (Eligible
                  total: <strong>{formatCurrency(stats.eligiblePayoutTotal)}</strong> — no automatic
                  bank transfer or escrow is executed.)
                </div>
              </div>

              {payouts.length > 0 ? (
                <div className="ag-table-wrap">
                  <div className="table-responsive">
                    <table className="table ag-table">
                      <thead>
                        <tr>
                          <th>Allocation</th>
                          <th>Job &amp; Order</th>
                          <th>Shipment</th>
                          <th>Allocated Fee</th>
                          <th>Payment</th>
                          <th>Delivery Confirm</th>
                          <th className="text-end">Payout Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payouts.map((alloc) => (
                          <tr key={alloc.id}>
                            <td className="fw-bold">#{alloc.id}</td>
                            <td>
                              <div className="fw-bold">Job #{alloc.transportJobId}</div>
                              <div className="small text-secondary">
                                Order #{alloc.purchaseRequestId}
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
                              {alloc.industryConfirmation || 'PENDING'}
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
                  title="No collector payout allocations yet"
                  description="Payout allocation records appear automatically once an industry buyer completes payment for a transport job you accepted."
                />
              )}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}

export default CollectorDashboard;
