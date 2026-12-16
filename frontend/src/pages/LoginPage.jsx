import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sprout } from 'lucide-react';
import { useAuth } from '../context/authContextObject';
import { getRoleHomePath } from '../utils/roleUtils';
import { AUTH_AGRICULTURE_IMAGE, handleImageError } from '../utils/residueMedia';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';

function LoginPage() {
  const { isAuthenticated, user, login, sessionNotice, clearSessionNotice } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const registeredEmail = location.state?.registeredEmail || '';
  const registeredMessage = location.state?.registeredMessage || '';

  const [email, setEmail] = useState(registeredEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated && user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearSessionNotice();

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const loggedIn = await login({ email, password });
      const target = location.state?.from?.pathname || getRoleHomePath(loggedIn.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please verify your credentials.');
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
                  src={AUTH_AGRICULTURE_IMAGE}
                  alt="Golden agricultural fields"
                  onError={handleImageError}
                />
                <div className="ag-auth-visual-content">
                  <div>
                    <div className="ag-eyebrow" style={{ color: '#dcebc7' }}>
                      <Sprout size={15} />
                      Welcome Back
                    </div>
                    <h2 className="text-white mt-3 fw-bold" style={{ fontSize: 32, lineHeight: 1.2 }}>
                      Continue building a circular harvest supply chain.
                    </h2>
                    <p className="mt-3" style={{ color: '#d4e2d5', fontSize: 14.5, lineHeight: 1.7 }}>
                      Sign in to manage residue listings, review purchase requests, or
                      coordinate regional transport jobs.
                    </p>
                  </div>

                  <div className="p-3 rounded-3" style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)' }}>
                    <div className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: 13.5 }}>
                      <ShieldCheck size={17} style={{ color: '#b4d38d' }} />
                      JWT Role-Secured Access
                    </div>
                    <div className="mt-1" style={{ fontSize: 12.5, color: '#d8e6d9' }}>
                      Your workspace automatically routes to Farmer, Industry, or Collector tools based on your account role.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-7 d-flex align-items-center">
              <div className="ag-card p-4 p-md-5 w-100">
                <div className="mb-4">
                  <div className="ag-eyebrow mb-2">Account Sign In</div>
                  <h1 className="mb-2" style={{ fontSize: 30, fontWeight: 800 }}>
                    Log in to AgriLoop
                  </h1>
                  <p className="mb-0" style={{ color: '#657568', fontSize: 14.5 }}>
                    Enter your registered email and password to access your dashboard.
                  </p>
                </div>

                {registeredMessage && (
                  <div className="alert alert-success py-2 small">{registeredMessage}</div>
                )}

                {sessionNotice && (
                  <div className="alert alert-warning py-2 small">{sessionNotice}</div>
                )}

                {error && <div className="alert alert-danger py-2 small">{error}</div>}

                <form onSubmit={handleSubmit} className="d-flex flex-column gap-3" noValidate>
                  <div>
                    <label className="ag-label" htmlFor="loginEmail">
                      Email Address
                    </label>
                    <div className="position-relative">
                      <Mail
                        size={16}
                        style={{
                          position: 'absolute',
                          left: 14,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#708073',
                        }}
                      />
                      <input
                        id="loginEmail"
                        type="email"
                        className="ag-input"
                        style={{ paddingLeft: 40 }}
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="ag-label" htmlFor="loginPassword">
                      Password
                    </label>
                    <div className="position-relative">
                      <Lock
                        size={16}
                        style={{
                          position: 'absolute',
                          left: 14,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#708073',
                        }}
                      />
                      <input
                        id="loginPassword"
                        type={showPassword ? 'text' : 'password'}
                        className="ag-input"
                        style={{ paddingLeft: 40, paddingRight: 42 }}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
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
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="ag-btn-primary py-3 mt-2"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Signing in...' : 'Sign In to Workspace'}
                    <ArrowRight size={16} />
                  </button>
                </form>

                <div className="mt-4 pt-3 border-top text-center" style={{ fontSize: 14, color: '#657568' }}>
                  New to AgriLoop?{' '}
                  <Link to="/register" className="fw-bold" style={{ color: '#244c34' }}>
                    Create an account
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

export default LoginPage;
