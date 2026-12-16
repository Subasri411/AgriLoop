import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  MapPin,
  Phone,
  Sprout,
  Truck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import { ROLES, getRoleHomePath } from '../utils/roleUtils';
import { HERO_AGRICULTURE_IMAGE, handleImageError } from '../utils/residueMedia';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';

const ROLE_OPTIONS = [
  {
    value: ROLES.FARMER,
    title: 'Farmer',
    subtitle: 'List crop residues & approve buyer requests',
    icon: Sprout,
  },
  {
    value: ROLES.INDUSTRY,
    title: 'Industry Buyer',
    subtitle: 'Source residues & confirm deliveries',
    icon: Building2,
  },
  {
    value: ROLES.COLLECTOR,
    title: 'Collector',
    subtitle: 'Accept transport jobs & update transit',
    icon: Truck,
  },
];

function RegisterPage() {
  const { isAuthenticated, user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    password: '',
    confirmPassword: '',
    role: ROLES.FARMER,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated && user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      setError('Full name or organization name is required.');
      return;
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!form.password || form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    if (!Object.values(ROLES).includes(form.role)) {
      setError('Please select a valid account role.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      await register(form);
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: form.email.trim(),
          registeredMessage:
            'Account created successfully! Sign in with your email and password to open your workspace.',
        },
      });
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <div className="ag-auth-shell py-4 py-lg-5">
        <div className="container">
          <div className="row g-4 align-items-stretch">
            <div className="col-lg-5 d-none d-lg-block">
              <div className="ag-auth-visual h-100">
                <img
                  src={HERO_AGRICULTURE_IMAGE}
                  alt="Green fields and sustainable farming"
                  onError={handleImageError}
                />
                <div className="ag-auth-visual-content">
                  <div>
                    <div className="ag-eyebrow" style={{ color: '#dcebc7' }}>
                      <Sprout size={15} />
                      Join AgriLoop
                    </div>
                    <h2 className="text-white mt-3 fw-bold" style={{ fontSize: 32, lineHeight: 1.2 }}>
                      Connect with regional biomass buyers, farms, and fleets.
                    </h2>
                    <p className="mt-3" style={{ color: '#d4e2d5', fontSize: 14.5, lineHeight: 1.7 }}>
                      Choose the role that fits your part in the circular agricultural
                      supply chain. Your workspace unlocks immediately upon sign-in.
                    </p>
                  </div>

                  <div
                    className="p-4 rounded-4"
                    style={{
                      background: 'rgba(255, 255, 255, 0.11)',
                      backdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                    }}
                  >
                    <div
                      className="text-uppercase fw-bold mb-3"
                      style={{ fontSize: 11, letterSpacing: '0.1em', color: '#dcebc7' }}
                    >
                      How Your Role Fits Into The Loop
                    </div>
                    <div className="d-flex flex-column gap-3" style={{ fontSize: 13.5, color: '#edf4ee' }}>
                      <div>
                        <strong className="d-block text-white">1. Farmers</strong>
                        <span style={{ color: '#d2e2d4' }}>
                          Publish crop residues &amp; accept or reject buyer purchase offers.
                        </span>
                      </div>
                      <div>
                        <strong className="d-block text-white">2. Industry Buyers</strong>
                        <span style={{ color: '#d2e2d4' }}>
                          Search regional supply by type &amp; volume, request stock, and confirm receipt.
                        </span>
                      </div>
                      <div>
                        <strong className="d-block text-white">3. Transport Collectors</strong>
                        <span style={{ color: '#d2e2d4' }}>
                          Claim dispatch jobs and log pickup, transit, and delivery completion.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="ag-card p-4 p-md-5">
                <div className="mb-4">
                  <div className="ag-eyebrow mb-2">Create Account</div>
                  <h1 className="mb-2" style={{ fontSize: 30, fontWeight: 800 }}>
                    Register on AgriLoop
                  </h1>
                  <p className="mb-0" style={{ color: '#657568', fontSize: 14.5 }}>
                    Select your marketplace role and complete your profile details.
                  </p>
                </div>

                {error && <div className="alert alert-danger py-2 small">{error}</div>}

                <form onSubmit={handleSubmit} className="d-flex flex-column gap-3" noValidate>
                  <div>
                    <span className="ag-label">Select Your Role *</span>
                    <div className="row g-2">
                      {ROLE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const selected = form.role === opt.value;
                        return (
                          <div className="col-sm-4" key={opt.value}>
                            <button
                              type="button"
                              className={`ag-role-selector h-100 ${selected ? 'selected' : ''}`}
                              onClick={() => setForm((prev) => ({ ...prev, role: opt.value }))}
                            >
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <Icon size={17} style={{ color: '#244c34' }} />
                                <strong style={{ fontSize: 13.5, color: '#1d3d2a' }}>
                                  {opt.title}
                                </strong>
                              </div>
                              <div style={{ fontSize: 11.5, color: '#657568', lineHeight: 1.4 }}>
                                {opt.subtitle}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regName">
                        Full Name / Organization *
                      </label>
                      <div className="position-relative">
                        <User
                          size={15}
                          style={{
                            position: 'absolute',
                            left: 13,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: '#708073',
                          }}
                        />
                        <input
                          id="regName"
                          type="text"
                          className="ag-input"
                          style={{ paddingLeft: 38 }}
                          placeholder="e.g., Rajesh Farms"
                          value={form.name}
                          onChange={handleChange('name')}
                          required
                        />
                      </div>
                    </div>

                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regEmail">
                        Email Address *
                      </label>
                      <input
                        id="regEmail"
                        type="email"
                        className="ag-input"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={handleChange('email')}
                        autoComplete="email"
                        required
                      />
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regPhone">
                        Phone Number
                      </label>
                      <div className="position-relative">
                        <Phone
                          size={15}
                          style={{
                            position: 'absolute',
                            left: 13,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: '#708073',
                          }}
                        />
                        <input
                          id="regPhone"
                          type="tel"
                          className="ag-input"
                          style={{ paddingLeft: 38 }}
                          placeholder="+91 98765 43210"
                          value={form.phone}
                          onChange={handleChange('phone')}
                        />
                      </div>
                    </div>

                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regLocation">
                        City / District
                      </label>
                      <div className="position-relative">
                        <MapPin
                          size={15}
                          style={{
                            position: 'absolute',
                            left: 13,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: '#708073',
                          }}
                        />
                        <input
                          id="regLocation"
                          type="text"
                          className="ag-input"
                          style={{ paddingLeft: 38 }}
                          placeholder="e.g., Ludhiana, Punjab"
                          value={form.location}
                          onChange={handleChange('location')}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regPassword">
                        Password *
                      </label>
                      <div className="position-relative">
                        <input
                          id="regPassword"
                          type={showPassword ? 'text' : 'password'}
                          className="ag-input"
                          style={{ paddingRight: 40 }}
                          placeholder="Minimum 6 characters"
                          value={form.password}
                          onChange={handleChange('password')}
                          autoComplete="new-password"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          style={{
                            position: 'absolute',
                            right: 10,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'transparent',
                            border: 'none',
                            color: '#657568',
                            padding: 4,
                          }}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="col-sm-6">
                      <label className="ag-label" htmlFor="regConfirmPassword">
                        Confirm Password *
                      </label>
                      <input
                        id="regConfirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        className="ag-input"
                        placeholder="Re-enter password"
                        value={form.confirmPassword}
                        onChange={handleChange('confirmPassword')}
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="ag-btn-primary py-3 mt-2"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Creating account...' : 'Create AgriLoop Account'}
                    <ArrowRight size={16} />
                  </button>
                </form>

                <div className="mt-4 pt-3 border-top text-center" style={{ fontSize: 14, color: '#657568' }}>
                  Already registered?{' '}
                  <Link to="/login" className="fw-bold" style={{ color: '#244c34' }}>
                    Log in here
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default RegisterPage;
