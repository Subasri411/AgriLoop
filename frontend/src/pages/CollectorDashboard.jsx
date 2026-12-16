import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Info,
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
import { formatDateTime } from '../utils/roleUtils';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardLoadingSkeleton from '../components/common/DashboardLoadingSkeleton';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import TransportProgressStepper from '../components/common/TransportProgressStepper';

async function fetchCollectorWorkspace(collectorId) {
  const [avail, assigned] = await Promise.all([
    getAvailableTransportJobs(),
    collectorId ? getCollectorJobs(collectorId) : Promise.resolve([]),
  ]);
  return {
    available: Array.isArray(avail) ? avail : [],
    assigned: Array.isArray(assigned) ? assigned : [],
  };
}

function CollectorDashboard() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [activeTab, setActiveTab] = useState('available');
  const [availableJobs, setAvailableJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [busyJobAction, setBusyJobAction] = useState(null);

  const loadJobs = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchCollectorWorkspace(userId);
      setAvailableJobs(data.available);
      setMyJobs(data.assigned);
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
        setAvailableJobs(data.available);
        setMyJobs(data.assigned);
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
    return {
      available: availableJobs.length,
      assigned,
      inTransit,
      awaitingConfirm,
      completed,
    };
  }, [availableJobs.length, myJobs]);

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
        await acceptTransportJob(jobId, user.id);
        setBanner(`Transport job #${jobId} accepted and added to your assigned queue.`);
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
                  {availableJobs.map((job) => (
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
                  ))}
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
                  {myJobs.map((job) => (
                    <div className="ag-card p-4" key={job.id}>
                      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="ag-tag">Job #{job.id}</span>
                            <span className="small text-secondary fw-semibold">
                              Purchase Request #{job.purchaseRequestId}
                            </span>
                          </div>
                          <div className="small text-secondary">
                            Created: {formatDateTime(job.createdAt)}
                          </div>
                        </div>

                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <StatusBadge status={job.status} />
                          {job.status === 'ASSIGNED' && (
                            <button
                              type="button"
                              className="ag-btn-primary py-2 px-3"
                              style={{ fontSize: 13 }}
                              disabled={busyJobAction !== null}
                              onClick={() => handleJobAction(job.id, 'pickup')}
                            >
                              {busyJobAction === `pickup-${job.id}`
                                ? 'Updating...'
                                : 'Confirm Pickup'}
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
                  ))}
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
        </>
      )}
    </DashboardLayout>
  );
}

export default CollectorDashboard;
