import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Flame,
  Leaf,
  PackageCheck,
  Recycle,
  Search,
  ShieldCheck,
  Sprout,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import { getRoleHomePath, getRoleLabel } from '../utils/roleUtils';
import {
  HERO_AGRICULTURE_IMAGE,
  SUSTAINABILITY_IMAGE,
  getResidueImage,
  handleImageError,
} from '../utils/residueMedia';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';

const RESIDUE_CATEGORIES = [
  {
    name: 'Rice Straw',
    category: 'Paddy Field Residue',
    description:
      'Dry baled paddy straw prepared for biomass power pellets, mushroom cultivation substrate, and fiberboard mills.',
    tag: 'Zero-Burn Priority',
    useCase: 'Bio-Pellets · Substrate · Paperboard',
  },
  {
    name: 'Wheat Straw',
    category: 'Cereal Crop Residue',
    description:
      'Clean post-harvest straw bales supplying molded biodegradable packaging, pulp production, and livestock bedding.',
    tag: 'High Industrial Demand',
    useCase: 'Pulp Mills · Packaging · Bedding',
  },
  {
    name: 'Sugarcane Bagasse',
    category: 'Agro-Industrial Fiber',
    description:
      'Fibrous renewable cane residue ideal for molded compostable tableware, paper mills, and industrial cogeneration.',
    tag: 'Circular Packaging',
    useCase: 'Tableware · Paper · Cogeneration',
  },
  {
    name: 'Coconut Residue',
    category: 'Husk, Shell & Coir',
    description:
      'Sorted dry coconut husks, shells, and raw coir fibers suited for activated carbon, biochar kilns, and coir composites.',
    tag: 'Biochar & Coir',
    useCase: 'Activated Carbon · Coir · Biochar',
  },
];

const PIPELINE_STAGES = [
  {
    step: 'Stage 01',
    actor: 'Farmer',
    title: 'Publish & Approve',
    description:
      'Farmers list harvested residue lots with quantity, unit pricing, and pickup location, then review buyer offers.',
    stateLabel: 'Status: Available → Request Accepted',
    icon: Sprout,
  },
  {
    step: 'Stage 02',
    actor: 'Industry',
    title: 'Source & Request',
    description:
      'Industrial buyers search regional stock by material, quantity, and location, then submit purchase requests.',
    stateLabel: 'Stock auto-deducts on approval',
    icon: Search,
  },
  {
    step: 'Stage 03',
    actor: 'Collector',
    title: 'Pickup & Transit',
    description:
      'Transport jobs open automatically upon approval. Collectors claim jobs and log pickup through delivery milestones.',
    stateLabel: 'Assigned → In Transit → Delivered',
    icon: Truck,
  },
  {
    step: 'Stage 04',
    actor: 'Industry',
    title: 'Verify & Close Loop',
    description:
      'Industry buyers inspect the shipment and confirm receipt online to finalize the circular transaction.',
    stateLabel: 'Delivered → Confirmed & Completed',
    icon: PackageCheck,
  },
];

const ROLE_BENEFITS = [
  {
    role: 'Farmers',
    tagline: 'Monetize Post-Harvest Residues',
    icon: Sprout,
    ctaLabel: 'Register as Farmer',
    benefits: [
      'List rice straw, wheat straw, bagasse, or coconut residue with transparent unit pricing.',
      'Accept or reject incoming industry purchase requests directly from one dashboard.',
      'Automatic stock deduction and transport job dispatch whenever you approve an order.',
    ],
  },
  {
    role: 'Industries',
    tagline: 'Reliable Circular Feedstock',
    icon: Building2,
    ctaLabel: 'Register as Industry',
    benefits: [
      'Filter verified regional listings by residue type, location, available volume, and unit price.',
      'Submit structured purchase requests and track farmer approval status in real time.',
      'Look up assigned transport jobs and confirm delivery receipt to complete procurement.',
    ],
  },
  {
    role: 'Collectors',
    tagline: 'Structured Dispatch Queue',
    icon: Truck,
    ctaLabel: 'Register as Collector',
    benefits: [
      'Access open transport jobs automatically created from farmer-approved purchase orders.',
      'Accept available jobs and advance milestones from pickup to in-transit to delivered.',
      'Maintain transparent handoff records shared directly with industrial receiving teams.',
    ],
  },
];

const SUSTAINABILITY_PILLARS = [
  {
    title: 'Replace Open Field Burning',
    metric: 'Zero-Burn',
    detail:
      'Gives paddy and wheat growers a structured commercial outlet immediately after harvest instead of burning.',
    icon: Flame,
  },
  {
    title: 'Secondary Rural Income',
    metric: 'Farm-Gate Value',
    detail:
      'Farmers set transparent per-unit pricing and retain full approval control over every buyer purchase offer.',
    icon: Sprout,
  },
  {
    title: 'Traceable Chain of Custody',
    metric: '3-Party Handshake',
    detail:
      'Connects listing stock deduction, collector transit milestones, and industry delivery confirmation in one record.',
    icon: ShieldCheck,
  },
];

function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const dashboardPath = getRoleHomePath(user?.role);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.replace('#', '');
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  return (
    <div className="agriloop-page d-flex flex-column">
      <Navbar />

      {/* 1. Hero Section */}
      <section className="ag-hero">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <div className="ag-eyebrow ag-eyebrow-pill">
                <Sprout size={14} />
                B2B Agricultural Residue Exchange
              </div>

              <h1>
                Every harvest has a <span>second life.</span>
              </h1>

              <p className="ag-hero-copy">
                AgriLoop connects farmers, industrial buyers, and regional transport
                collectors in one role-secured marketplace—turning post-harvest crop
                residues into reliable industrial raw materials.
              </p>

              <div className="d-flex flex-wrap gap-3 mt-4">
                {isAuthenticated && user ? (
                  <Link to={dashboardPath} className="ag-btn-primary">
                    Open {getRoleLabel(user.role)} Dashboard <ArrowRight size={17} />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="ag-btn-primary">
                      Join AgriLoop <ArrowRight size={17} />
                    </Link>
                    <Link to="/login" className="ag-btn-light">
                      Sign in to Workspace
                    </Link>
                  </>
                )}
              </div>

              <div className="d-flex flex-wrap gap-4 mt-4 pt-2">
                <div className="ag-trust-item">
                  <CheckCircle2 size={16} /> JWT role-based access
                </div>
                <div className="ag-trust-item">
                  <CheckCircle2 size={16} /> Automatic stock deduction
                </div>
                <div className="ag-trust-item">
                  <CheckCircle2 size={16} /> End-to-end delivery sign-off
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="ag-hero-image-wrap">
                <img
                  className="ag-hero-image"
                  src={HERO_AGRICULTURE_IMAGE}
                  alt="Green crop fields and neatly baled post-harvest straw ready for industrial reuse"
                  onError={handleImageError}
                />
                <div className="ag-image-note">
                  <div className="d-flex align-items-center gap-3">
                    <div className="ag-role-icon" style={{ width: 42, height: 42 }}>
                      <Recycle size={20} />
                    </div>
                    <div>
                      <strong>Verified Circular Supply Chain</strong>
                      <small>Live stock, request approvals &amp; tracked transit</small>
                    </div>
                  </div>
                  <div className="ag-hero-pill-chain">
                    <span>Farmer</span>
                    <ChevronRight size={13} />
                    <span>Industry</span>
                    <ChevronRight size={13} />
                    <span>Collector</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <section className="ag-trust">
        <div className="container">
          <div className="row g-3 justify-content-between">
            <div className="col-6 col-lg-auto">
              <div className="ag-trust-item">
                <Sprout size={18} /> Empowering Farmers
              </div>
            </div>
            <div className="col-6 col-lg-auto">
              <div className="ag-trust-item">
                <Building2 size={18} /> Supplying Industries
              </div>
            </div>
            <div className="col-6 col-lg-auto">
              <div className="ag-trust-item">
                <Truck size={18} /> Coordinating Collectors
              </div>
            </div>
            <div className="col-6 col-lg-auto">
              <div className="ag-trust-item">
                <Leaf size={18} /> Preventing Stubble Burning
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Residue Categories: Rice Straw, Wheat Straw, Sugarcane Bagasse, Coconut Residue */}
      <section className="ag-section" id="categories">
        <div className="container">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-5">
            <div>
              <div className="ag-eyebrow mb-3">Core Biomass Categories</div>
              <h2 className="ag-section-title mb-3">
                Agricultural waste is industrial raw material.
              </h2>
              <p className="ag-section-copy mb-0">
                Standardized post-harvest feedstocks traded across bio-energy, molded
                packaging, pulp mills, and biochar processing facilities.
              </p>
            </div>
            <Link
              to={isAuthenticated ? dashboardPath : '/register'}
              className="ag-text-link"
            >
              {isAuthenticated ? 'Browse live listings' : 'Register to browse live stock'}{' '}
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="row g-4">
            {RESIDUE_CATEGORIES.map((item) => (
              <div className="col-sm-6 col-lg-3" key={item.name}>
                <article className="ag-residue-card">
                  <div className="ag-residue-img-wrap">
                    <img
                      src={getResidueImage(item.name)}
                      alt={item.name}
                      className="ag-residue-img"
                      onError={handleImageError}
                    />
                  </div>
                  <div className="ag-residue-content">
                    <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                      <span className="text-secondary small fw-semibold">{item.category}</span>
                      <span className="ag-tag">{item.tag}</span>
                    </div>
                    <h3>{item.name}</h3>
                    <p
                      className="mb-3 flex-grow-1"
                      style={{ color: '#5b6c5e', fontSize: 13.5, lineHeight: 1.65 }}
                    >
                      {item.description}
                    </p>
                    <div
                      className="pt-2 mb-3 border-top"
                      style={{ fontSize: 12, fontWeight: 700, color: '#475c4b' }}
                    >
                      {item.useCase}
                    </div>
                    <Link
                      to={isAuthenticated ? dashboardPath : '/register'}
                      className="ag-text-link"
                    >
                      {isAuthenticated ? 'Open workspace' : 'Trade this material'}{' '}
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Farmer -> Industry -> Collector Workflow Visualization */}
      <section className="ag-section ag-section-muted" id="workflow">
        <div className="container">
          <div className="text-center mb-5">
            <div className="ag-eyebrow mb-3">Farmer → Industry → Collector Workflow</div>
            <h2 className="ag-section-title">One connected circular lifecycle.</h2>
            <p className="ag-section-copy mx-auto mt-3">
              Every listing moves through a deterministic four-stage handshake—combining
              inventory deduction, automated job creation, and verified delivery sign-off.
            </p>
          </div>

          <div className="ag-pipeline-grid">
            {PIPELINE_STAGES.map((stage, index) => {
              const Icon = stage.icon;
              const isLast = index === PIPELINE_STAGES.length - 1;
              return (
                <div className="position-relative" key={stage.step}>
                  <article className="ag-pipeline-card">
                    <div className="ag-pipeline-top">
                      <div className="ag-pipeline-icon">
                        <Icon size={22} />
                      </div>
                      <span className="ag-pipeline-actor">
                        {stage.step} · {stage.actor}
                      </span>
                    </div>
                    <h3>{stage.title}</h3>
                    <p>{stage.description}</p>
                    <div className="ag-pipeline-state">
                      <CheckCircle2 size={14} style={{ color: '#5c8240', flexShrink: 0 }} />
                      <span>{stage.stateLabel}</span>
                    </div>
                  </article>

                  {!isLast && (
                    <div className="ag-pipeline-connector" aria-hidden="true">
                      <ArrowRight size={18} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Separate Role-Benefit Sections */}
      <section className="ag-section ag-dark-section" id="roles">
        <div className="container position-relative">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-5">
            <div>
              <div className="ag-eyebrow mb-3" style={{ color: '#b4d38d' }}>
                Dedicated Role Workspaces
              </div>
              <h2 className="ag-section-title mb-3">
                Purpose-built tools for each participant.
              </h2>
              <p className="ag-section-copy mb-0">
                Each account role unlocks a focused workspace aligned with real marketplace
                permissions—keeping listings, procurement, and transit separate and auditable.
              </p>
            </div>
          </div>

          <div className="row g-4">
            {ROLE_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div className="col-lg-4" key={item.role}>
                  <section className="ag-role-section-card" aria-label={`${item.role} benefits`}>
                    <div className="d-flex align-items-center gap-3">
                      <div className="ag-role-icon">
                        <Icon size={22} />
                      </div>
                      <div>
                        <div className="ag-role-subtitle">{item.tagline}</div>
                        <h3>{item.role}</h3>
                      </div>
                    </div>

                    <ul className="ag-role-benefits">
                      {item.benefits.map((benefit) => (
                        <li key={benefit}>
                          <CheckCircle2 size={16} />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      to={isAuthenticated ? dashboardPath : '/register'}
                      className="ag-btn-light w-100"
                    >
                      {isAuthenticated ? `Open ${getRoleLabel(user?.role)} Workspace` : item.ctaLabel}{' '}
                      <ArrowRight size={15} />
                    </Link>
                  </section>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Sustainability & Circular Economy Section */}
      <section className="ag-section" id="sustainability">
        <div className="container">
          <div className="ag-impact-band">
            <div className="row align-items-center g-4 g-lg-5">
              <div className="col-lg-5">
                <img
                  src={SUSTAINABILITY_IMAGE}
                  alt="Tractor loading baled agricultural residue across sustainable striped farmland"
                  onError={handleImageError}
                  style={{
                    width: '100%',
                    height: 330,
                    objectFit: 'cover',
                    borderRadius: 18,
                    boxShadow: '0 14px 32px rgba(20, 44, 30, 0.12)',
                  }}
                />
              </div>

              <div className="col-lg-7">
                <div className="ag-eyebrow mb-2">Sustainability &amp; Circular Economy</div>
                <h2
                  className="ag-section-title mb-3"
                  style={{ fontSize: 'clamp(26px, 3vw, 37px)' }}
                >
                  Turning post-harvest surplus into climate-positive supply chains.
                </h2>
                <p className="ag-section-copy mb-4">
                  Millions of tons of rice straw, wheat straw, and cane residue are burned
                  or discarded each harvest due to fragmented buyer discovery and transport
                  gaps. AgriLoop replaces waste with structured regional matching.
                </p>

                <div className="row g-3">
                  {SUSTAINABILITY_PILLARS.map((pillar) => {
                    const Icon = pillar.icon;
                    return (
                      <div className="col-md-4" key={pillar.title}>
                        <div className="ag-impact-metric">
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <Icon size={18} style={{ color: '#4f7536' }} />
                          </div>
                          <strong>{pillar.metric}</strong>
                          <div className="fw-bold mt-1" style={{ fontSize: 13.5 }}>
                            {pillar.title}
                          </div>
                          <p
                            className="mb-0 mt-1"
                            style={{ fontSize: 12.5, color: '#5b6c5e', lineHeight: 1.55 }}
                          >
                            {pillar.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Strong Registration CTA */}
      <section className="pb-5 mb-3">
        <div className="container">
          <div className="ag-cta">
            <div className="ag-eyebrow mb-3" style={{ color: '#b4d38d' }}>
              Ready to Join AgriLoop?
            </div>
            <h2 className="ag-section-title mx-auto" style={{ maxWidth: 660 }}>
              Launch your circular residue workflow in under a minute.
            </h2>
            <p className="ag-section-copy mx-auto mt-3 mb-4">
              Create your Farmer, Industry Buyer, or Collector account and coordinate
              verified agricultural residue trade end to end.
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-3">
              {isAuthenticated ? (
                <Link to={dashboardPath} className="ag-btn-light">
                  Open {getRoleLabel(user?.role)} Dashboard <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="ag-btn-light">
                    Create Free Account <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/login"
                    className="ag-btn-ghost"
                    style={{ color: '#e7f1e8', borderColor: 'rgba(255,255,255,0.28)' }}
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default LandingPage;
