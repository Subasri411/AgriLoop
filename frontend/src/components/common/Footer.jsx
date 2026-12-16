import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';

function Footer() {
  return (
    <footer className="ag-footer">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-5">
            <Link to="/" className="ag-brand">
              <span className="ag-brand-mark">
                <Leaf size={18} />
              </span>
              <span className="ag-brand-text">
                Agri<span className="ag-brand-accent">Loop</span>
              </span>
            </Link>
            <p className="mt-3 mb-0" style={{ maxWidth: 370 }}>
              B2B agricultural residue marketplace connecting farmers, industrial
              processors, and regional transport collectors to build verifiable circular
              biomass supply chains.
            </p>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="text-white fw-bold mb-3">Marketplace</h6>
            <div className="d-flex flex-column gap-2">
              <Link to="/#categories">Residue Categories</Link>
              <Link to="/#workflow">Workflow</Link>
              <Link to="/#roles">Role Benefits</Link>
              <Link to="/#sustainability">Sustainability</Link>
            </div>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="text-white fw-bold mb-3">Workspaces</h6>
            <div className="d-flex flex-column gap-2">
              <Link to="/register">Register Account</Link>
              <Link to="/login">Sign In</Link>
              <Link to="/farmer">Farmer Studio</Link>
              <Link to="/industry">Industry Hub</Link>
              <Link to="/collector">Collector Console</Link>
            </div>
          </div>

          <div className="col-lg-3">
            <h6 className="text-white fw-bold mb-3">Circular Mission</h6>
            <p className="mb-0">
              Eliminating open stubble burning
              <br />
              Unlocking direct farm residue income
              <br />
              Coordinating verified biomass logistics
            </p>
          </div>
        </div>

        <div className="ag-footer-bottom d-flex flex-wrap justify-content-between gap-2">
          <span>© {new Date().getFullYear()} AgriLoop B2B Residue Marketplace.</span>
          <span>Giving every post-harvest residue a verified second life.</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
