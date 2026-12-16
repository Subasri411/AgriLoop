import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Info,
  PackageSearch,
  Search,
  ShieldCheck,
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
  completeDemoPayment,
  createRazorpayOrder,
  ensureRazorpayCheckoutLoaded,
  getIndustryPaymentSummaries,
  getPublicPaymentConfig,
  reportPaymentFailure,
  verifyRazorpayPayment,
} from '../api/paymentApi';
import DemoCheckoutModal from '../components/payments/DemoCheckoutModal';
import {
  formatCurrency,
  formatDateTime,
  formatFarmerAttribution,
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
  const [avail, all, myRequests, myJobs, myPayments, paymentConfig] = await Promise.all([
    getAvailableResidues(),
    getAllResidues(),
    industryId ? getIndustryRequests(industryId) : Promise.resolve([]),
    industryId ? getIndustryJobs(industryId) : Promise.resolve([]),
    industryId ? getIndustryPaymentSummaries(industryId) : Promise.resolve([]),
    getPublicPaymentConfig().catch(() => null),
  ]);
  return {
    available: Array.isArray(avail) ? avail : [],
    all: Array.isArray(all) ? all : [],
    requests: Array.isArray(myRequests) ? myRequests : [],
    jobs: Array.isArray(myJobs) ? myJobs : [],
    payments: Array.isArray(myPayments) ? myPayments : [],
    paymentProvider: paymentConfig?.paymentProvider || 'DEMO',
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
  const [paymentSummaries, setPaymentSummaries] = useState([]);
  const [paymentProvider, setPaymentProvider] = useState('DEMO');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [payingRequestId, setPayingRequestId] = useState(null);
  const [demoCheckoutOrder, setDemoCheckoutOrder] = useState(null);
  const [isDemoProcessing, setIsDemoProcessing] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minQtyFilter, setMinQtyFilter] = useState('');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');
  const [showUnavailable, setShowUnavailable] = useState(false);

  // Modals & request state
  const [selectedListing, setSelectedListing] = useState(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestSubmitError, setRequestSubmitError] = useState('');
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
      setPaymentProvider(data.paymentProvider);
      if (userId) {
        setRequests(data.requests);
        setJobs(data.jobs);
        setPaymentSummaries(data.payments);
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
        setPaymentProvider(data.paymentProvider);
        if (userId) {
          setRequests(data.requests);
          setJobs(data.jobs);
          setPaymentSummaries(data.payments);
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

  const paymentByRequestId = useMemo(() => {
    const map = new Map();
    paymentSummaries.forEach((summary) => {
      if (summary.purchaseRequestId != null) {
        map.set(summary.purchaseRequestId, summary);
      }
    });
    return map;
  }, [paymentSummaries]);

  const readyToPaySummaries = useMemo(
    () => paymentSummaries.filter((summary) => summary.canPay),
    [paymentSummaries],
  );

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
    setRequestSubmitError('');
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
    setRequestSubmitError('');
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
        const [myRequests, myJobs, myPayments] = await Promise.all([
          getIndustryRequests(created.industryId),
          getIndustryJobs(created.industryId),
          getIndustryPaymentSummaries(created.industryId),
        ]);
        setRequests(Array.isArray(myRequests) ? myRequests : []);
        setJobs(Array.isArray(myJobs) ? myJobs : []);
        setPaymentSummaries(Array.isArray(myPayments) ? myPayments : []);
      }
    } catch (err) {
      const msg = err.message || 'Failed to submit purchase request.';
      setRequestSubmitError(msg);
      setError(msg);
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

  const handlePayNow = async (purchaseRequestId) => {
    const existing = paymentByRequestId.get(purchaseRequestId);
    if (existing?.paid) {
      setBanner(`Order #${purchaseRequestId} has already been paid and verified.`);
      return;
    }

    setPayingRequestId(purchaseRequestId);
    setError('');
    setBanner('');

    try {
      const order = await createRazorpayOrder(purchaseRequestId);

      if (String(order.paymentProvider || '').toUpperCase() === 'DEMO') {
        setDemoCheckoutOrder(order);
        return;
      }

      const RazorpayConstructor = await ensureRazorpayCheckoutLoaded();

      let checkoutSettled = false;

      const options = {
        key: order.razorpayKeyId,
        amount: order.amountPaise,
        currency: order.currency || 'INR',
        name: 'AgriLoop',
        description: `Order #${order.purchaseRequestId} (Residue + Transport + Service Fee)`,
        order_id: order.razorpayOrderId,
        prefill: {
          name: order.prefillName || user?.name || '',
          email: order.prefillEmail || user?.email || '',
          contact: order.prefillPhone || '',
        },
        notes: {
          purchaseRequestId: String(order.purchaseRequestId),
          transportJobId: String(order.transportJobId),
        },
        theme: {
          color: '#244c34',
        },
        handler: async (response) => {
          checkoutSettled = true;
          try {
            await verifyRazorpayPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setBanner(
              `Payment verified for Order #${order.purchaseRequestId} (${formatCurrency(order.totalAmountInr)}). The collector can now proceed with pickup and delivery.`,
            );
            await loadMarketplace();
          } catch (verifyErr) {
            setError(
              verifyErr.message ||
                'Payment verification failed on the server. Please check payment status.',
            );
            await loadMarketplace();
          } finally {
            setPayingRequestId(null);
          }
        },
        modal: {
          ondismiss: async () => {
            if (checkoutSettled) return;
            checkoutSettled = true;
            try {
              await reportPaymentFailure({
                razorpayOrderId: order.razorpayOrderId,
                failureCode: 'CHECKOUT_CANCELLED',
                failureReason: 'Buyer closed the Razorpay checkout modal before completing payment.',
                cancelled: true,
              });
              await loadMarketplace();
            } catch {
              // Ignore secondary logging failures on dismiss
            } finally {
              setError(
                `Payment cancelled for Order #${order.purchaseRequestId}. You can retry payment when ready.`,
              );
              setPayingRequestId(null);
            }
          },
        },
      };

      const rzp = new RazorpayConstructor(options);
      rzp.on('payment.failed', async (failureEvent) => {
        if (checkoutSettled) return;
        checkoutSettled = true;
        const errMeta = failureEvent?.error || {};
        try {
          await reportPaymentFailure({
            razorpayOrderId: order.razorpayOrderId,
            razorpayPaymentId: errMeta.metadata?.payment_id || null,
            failureCode: errMeta.code || 'RAZORPAY_PAYMENT_FAILED',
            failureReason:
              errMeta.description || errMeta.reason || 'Payment failed in Razorpay Checkout.',
            cancelled: false,
          });
          await loadMarketplace();
        } catch {
          // Ignore secondary failure logging error
        } finally {
          setError(
            errMeta.description ||
              `Payment failed for Order #${order.purchaseRequestId}. Please retry.`,
          );
          setPayingRequestId(null);
        }
      });

      rzp.open();
    } catch (err) {
      setError(err.message || 'Unable to initiate payment.');
      setPayingRequestId(null);
    }
  };

  const handleDemoOutcome = async (order, success) => {
    setIsDemoProcessing(true);
    setError('');
    try {
      await completeDemoPayment({
        orderId: order.razorpayOrderId,
        success,
        failureReason: success
          ? null
          : 'Simulated payment failure in Demo Payment Mode (No real money charged).',
      });
      setDemoCheckoutOrder(null);
      if (success) {
        setBanner(
          `Demo Payment recorded for Order #${order.purchaseRequestId} (${formatCurrency(order.totalAmountInr)} — No Real Money). Collector can now proceed with pickup and delivery.`,
        );
      } else {
        setError(
          `Simulated payment failure recorded for Order #${order.purchaseRequestId}. You can retry Demo Checkout when ready.`,
        );
      }
      await loadMarketplace();
    } catch (err) {
      setError(err.message || 'Unable to process simulated demo payment.');
    } finally {
      setIsDemoProcessing(false);
      setPayingRequestId(null);
    }
  };

  const handleDemoCancel = async () => {
    if (!demoCheckoutOrder) return;
    const order = demoCheckoutOrder;
    setIsDemoProcessing(true);
    try {
      await reportPaymentFailure({
        razorpayOrderId: order.razorpayOrderId,
        failureCode: 'DEMO_CHECKOUT_CANCELLED',
        failureReason: 'Buyer closed the Demo Payment checkout without completing simulation.',
        cancelled: true,
      });
      await loadMarketplace();
    } catch {
      // Ignore secondary logging error
    } finally {
      setDemoCheckoutOrder(null);
      setIsDemoProcessing(false);
      setPayingRequestId(null);
      setError(`Demo payment cancelled for Order #${order.purchaseRequestId}.`);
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
      id: 'payments',
      label: 'Payments & Breakdown',
      icon: CreditCard,
      count: readyToPaySummaries.length > 0 ? readyToPaySummaries.length : paymentSummaries.length,
    },
    {
      id: 'deliveries',
      label: 'Track & Confirm Delivery',
      icon: Truck,
      count: deliveredPendingJobs.length > 0 ? deliveredPendingJobs.length : jobs.length,
    },
  ];

  const getPaymentStatusLabel = (status) => {
    if (status === 'PENDING') return 'Payment Pending';
    return undefined;
  };

  const renderDeliveryCell = (job, paymentSummary) => {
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
    return (
      <div className="d-inline-flex flex-wrap align-items-center justify-content-end gap-2">
        <StatusBadge status={job.status} />
        {paymentSummary && (
          <StatusBadge
            status={paymentSummary.paymentStatus}
            labelOverride={getPaymentStatusLabel(paymentSummary.paymentStatus)}
          />
        )}
        {paymentSummary?.canPay && (
          <button
            type="button"
            className="ag-btn-primary py-1 px-3"
            style={{ fontSize: 12.5 }}
            disabled={payingRequestId !== null}
            onClick={() => handlePayNow(job.purchaseRequestId)}
          >
            <CreditCard size={13} />
            {payingRequestId === job.purchaseRequestId ? 'Opening...' : 'Pay Now'}
          </button>
        )}
      </div>
    );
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

      {/* Prominent Payment Required Alert Banner across all tabs */}
      {readyToPaySummaries.length > 0 && (
        <div
          className="ag-card p-3 p-md-4 mb-4"
          style={{ background: '#fbfcf8', borderColor: '#c9d7bd' }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              <CreditCard size={18} style={{ color: '#244c34' }} />
              <h2 className="h6 fw-bold mb-0" style={{ color: '#183524' }}>
                Orders Ready for Payment ({readyToPaySummaries.length})
              </h2>
            </div>
            <button
              type="button"
              className="ag-btn-ghost py-1 px-2"
              onClick={() => setActiveTab('payments')}
            >
              View payment breakdown
            </button>
          </div>

          <div className="d-flex flex-column gap-2">
            {readyToPaySummaries.map((summary) => {
              const req = requestMap.get(summary.purchaseRequestId);
              const listing = req ? listingMap.get(req.residueId) : null;
              return (
                <div
                  key={summary.purchaseRequestId}
                  className="bg-white rounded-3 border p-3 d-flex flex-wrap align-items-center justify-content-between gap-3"
                >
                  <div>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="ag-tag">Order #{summary.purchaseRequestId}</span>
                      {summary.transportJobId && (
                        <span className="small text-secondary fw-semibold">
                          Job #{summary.transportJobId}
                        </span>
                      )}
                      <StatusBadge
                        status={summary.paymentStatus}
                        labelOverride={getPaymentStatusLabel(summary.paymentStatus)}
                      />
                    </div>
                    <div className="fw-bold mt-1" style={{ color: '#183524' }}>
                      {listing ? listing.residueType : `Purchase Request #${summary.purchaseRequestId}`}
                      <span className="fw-normal text-secondary ms-2 small">
                        Residue {formatCurrency(summary.residueAmountInr)} + Transport{' '}
                        {formatCurrency(summary.transportFeeInr)} + Service Fee{' '}
                        {formatCurrency(summary.serviceFeeInr)} ={' '}
                        <strong className="text-dark">
                          {formatCurrency(summary.totalAmountInr)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="ag-btn-primary py-2 px-3"
                    disabled={payingRequestId !== null}
                    onClick={() => handlePayNow(summary.purchaseRequestId)}
                  >
                    <CreditCard size={15} />
                    {payingRequestId === summary.purchaseRequestId ? 'Opening Checkout...' : 'Pay Now'}
                  </button>
                </div>
              );
            })}
          </div>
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
                          const paymentSummary = paymentByRequestId.get(req.id);
                          const estTotal = listing
                            ? Number(req.requestedQuantity) * Number(listing.pricePerUnit)
                            : null;
                          return (
                            <tr key={req.id}>
                              <td>
                                <div className="fw-bold">#{req.id}</div>
                                <div className="small text-secondary">
                                  {formatFarmerAttribution(listing, req.farmerId)}
                                </div>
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
                              <td>
                                {paymentSummary?.transportFeeEstablished
                                  ? formatCurrency(paymentSummary.totalAmountInr)
                                  : estTotal !== null
                                    ? formatCurrency(estTotal)
                                    : '—'}
                              </td>
                              <td className="small text-secondary">{formatDateTime(req.requestDate)}</td>
                              <td>
                                <StatusBadge status={req.status} />
                              </td>
                              <td className="text-end">
                                {req.status === 'ACCEPTED' ? (
                                  renderDeliveryCell(job, paymentSummary)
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

          {activeTab === 'payments' && (
            <div className="d-flex flex-column gap-4">
              <div
                className="ag-card p-3 d-flex align-items-start gap-2"
                style={{ background: '#fbfcf8', fontSize: 13, color: '#506354' }}
              >
                <ShieldCheck size={17} className="mt-1 flex-shrink-0" style={{ color: '#4f7536' }} />
                <span>
                  All order totals are calculated on the backend in INR/paise using the farmer&apos;s
                  residue price, the collector&apos;s established transportation fee, and AgriLoop&apos;s
                  configured platform service fee.{' '}
                  {paymentProvider === 'DEMO' ? (
                    <>
                      <strong>Demo Payment – No Real Money</strong> mode is active for local testing.
                    </>
                  ) : (
                    <>
                      Payment must be verified via Razorpay Test Checkout before pickup can proceed.
                    </>
                  )}
                </span>
              </div>

              {paymentSummaries.length > 0 ? (
                <div className="d-flex flex-column gap-3">
                  {paymentSummaries.map((summary) => {
                    const req = requestMap.get(summary.purchaseRequestId);
                    const listing = req ? listingMap.get(req.residueId) : null;
                    const isFailedOrCancelled =
                      summary.paymentStatus === 'FAILED' || summary.paymentStatus === 'CANCELLED';

                    return (
                      <div className="ag-card p-4" key={summary.purchaseRequestId}>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="ag-tag">Order #{summary.purchaseRequestId}</span>
                              {summary.transportJobId && (
                                <span className="small text-secondary fw-semibold">
                                  Transport Job #{summary.transportJobId}
                                </span>
                              )}
                              <StatusBadge
                                status={summary.paymentStatus}
                                labelOverride={getPaymentStatusLabel(summary.paymentStatus)}
                              />
                              {(summary.paymentProvider || paymentProvider) === 'DEMO' && (
                                <span
                                  className="badge rounded-pill"
                                  style={{
                                    background: '#fff3cd',
                                    color: '#6b4e00',
                                    border: '1px solid #f0d58a',
                                    fontSize: 11,
                                  }}
                                >
                                  Demo Payment – No Real Money
                                </span>
                              )}
                            </div>
                            <h3 className="h5 fw-bold mb-1">
                              {listing
                                ? listing.residueType
                                : req
                                  ? `Listing #${req.residueId}`
                                  : `Purchase Request #${summary.purchaseRequestId}`}
                              {req && (
                                <span className="fw-normal text-secondary fs-6 ms-2">
                                  · {formatNumber(req.requestedQuantity)} {listing?.unit || 'units'}
                                </span>
                              )}
                            </h3>
                            <div className="small text-secondary">
                              {summary.transportFeeEstablished
                                ? `Collector #${summary.collectorId} assigned · Transport status: ${summary.transportStatus}`
                                : 'Awaiting collector acceptance to establish transportation fee'}
                            </div>
                          </div>

                          <div className="d-flex flex-wrap align-items-center gap-2">
                            {summary.canPay && (
                              <button
                                type="button"
                                className="ag-btn-primary py-2 px-3"
                                disabled={payingRequestId !== null}
                                onClick={() => handlePayNow(summary.purchaseRequestId)}
                              >
                                <CreditCard size={15} />
                                {payingRequestId === summary.purchaseRequestId
                                  ? 'Opening Checkout...'
                                  : isFailedOrCancelled
                                    ? 'Retry Payment'
                                    : 'Pay Now'}
                              </button>
                            )}
                            {summary.paid && (
                              <span className="small fw-bold" style={{ color: '#1e6b3a' }}>
                                Paid &amp; Verified
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className="rounded-3 p-3 border"
                          style={{ background: '#fbfcf8', borderColor: '#d7e2d3' }}
                        >
                          <div className="row g-2 small">
                            <div className="col-sm-6 col-md-3">
                              <div className="text-secondary">Residue Price (Farmer)</div>
                              <div className="fw-bold fs-6" style={{ color: '#183524' }}>
                                {formatCurrency(summary.residueAmountInr)}
                              </div>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <div className="text-secondary">Transportation Fee (Collector)</div>
                              <div className="fw-bold fs-6" style={{ color: '#183524' }}>
                                {summary.transportFeeEstablished
                                  ? formatCurrency(summary.transportFeeInr)
                                  : 'Pending Collector'}
                              </div>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <div className="text-secondary">AgriLoop Service Fee</div>
                              <div className="fw-bold fs-6" style={{ color: '#183524' }}>
                                {formatCurrency(summary.serviceFeeInr)}
                              </div>
                            </div>
                            <div className="col-sm-6 col-md-3">
                              <div className="text-secondary">Total Payable Amount</div>
                              <div className="fw-bold fs-5" style={{ color: '#244c34' }}>
                                {summary.transportFeeEstablished
                                  ? formatCurrency(summary.totalAmountInr)
                                  : 'Awaiting Transport Fee'}
                              </div>
                            </div>
                          </div>
                        </div>

                        {!summary.paid && !summary.transportFeeEstablished && (
                          <div className="mt-3 small text-secondary d-flex align-items-center gap-2">
                            <Info size={15} style={{ color: '#4f7536' }} />
                            <span>
                              A collector must accept the transport job first so the transportation
                              fee is established before checkout opens.
                            </span>
                          </div>
                        )}

                        {!summary.paid && isFailedOrCancelled && summary.failureReason && (
                          <div className="alert alert-warning py-2 px-3 small mt-3 mb-0 d-flex align-items-center gap-2">
                            <AlertCircle size={15} />
                            <span>{summary.failureReason}</span>
                          </div>
                        )}

                        {summary.paid && (
                          <div className="mt-3 pt-3 border-top small text-secondary d-flex flex-wrap justify-content-between gap-2">
                            <span>
                              {summary.paymentProvider === 'DEMO' ? (
                                <>
                                  Demo Order:{' '}
                                  <code className="text-dark">{summary.razorpayOrderId}</code> · Demo
                                  Ref: <code className="text-dark">{summary.razorpayPaymentId}</code>
                                </>
                              ) : (
                                <>
                                  Razorpay Order:{' '}
                                  <code className="text-dark">{summary.razorpayOrderId}</code> ·
                                  Payment:{' '}
                                  <code className="text-dark">{summary.razorpayPaymentId}</code>
                                </>
                              )}
                            </span>
                            <span>
                              {summary.paymentProvider === 'DEMO' ? 'Simulated:' : 'Verified:'}{' '}
                              {formatDateTime(summary.paidAt)}
                            </span>
                          </div>
                        )}

                        {summary.payoutAllocations?.length > 0 && (
                          <div className="mt-3 pt-3 border-top">
                            <div className="small fw-bold mb-2" style={{ color: '#183524' }}>
                              Recorded Payout Allocations (tracked in MySQL; no automatic transfer)
                            </div>
                            <div className="d-flex flex-wrap gap-2">
                              {summary.payoutAllocations.map((alloc) => (
                                <div
                                  key={alloc.id}
                                  className="px-3 py-2 rounded-3 border bg-white small d-flex align-items-center gap-2"
                                >
                                  <span className="fw-semibold">
                                    {alloc.recipientRole === 'AGRILOOP_PLATFORM'
                                      ? 'AgriLoop Fee'
                                      : alloc.recipientRole}
                                    : {formatCurrency(alloc.amountInr)}
                                  </span>
                                  <StatusBadge
                                    status={alloc.status}
                                    labelOverride={
                                      alloc.status === 'PENDING' ? 'Payout Pending' : undefined
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={CreditCard}
                  title="No accepted orders ready for payment"
                  description="Once a farmer accepts your purchase request, its payment breakdown and Razorpay checkout option will appear here."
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
                    const paymentSummary = paymentByRequestId.get(job.purchaseRequestId);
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
                              {paymentSummary && (
                                <StatusBadge
                                  status={paymentSummary.paymentStatus}
                                  labelOverride={getPaymentStatusLabel(
                                    paymentSummary.paymentStatus,
                                  )}
                                />
                              )}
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
                              {paymentSummary?.transportFeeEstablished && (
                                <> · Total Payable: {formatCurrency(paymentSummary.totalAmountInr)}</>
                              )}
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
                            {paymentSummary?.canPay && (
                              <button
                                type="button"
                                className="ag-btn-primary py-2 px-3"
                                disabled={payingRequestId !== null}
                                onClick={() => handlePayNow(job.purchaseRequestId)}
                              >
                                <CreditCard size={15} />
                                {payingRequestId === job.purchaseRequestId
                                  ? 'Opening...'
                                  : 'Pay Now'}
                              </button>
                            )}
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
        onHide={() => {
          setSelectedListing(null);
          setRequestSubmitError('');
        }}
        onSubmitRequest={handleSubmitRequest}
        isSubmitting={isSubmittingRequest}
        serverError={requestSubmitError}
        canRequest
      />

      <DemoCheckoutModal
        order={demoCheckoutOrder}
        show={Boolean(demoCheckoutOrder)}
        isProcessing={isDemoProcessing}
        onSimulateSuccess={(order) => handleDemoOutcome(order, true)}
        onSimulateFailure={(order) => handleDemoOutcome(order, false)}
        onCancel={handleDemoCancel}
      />
    </DashboardLayout>
  );
}

export default IndustryDashboard;
