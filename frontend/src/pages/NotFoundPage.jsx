import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';

function NotFoundPage() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />
      <main className="flex-grow-1 d-flex align-items-center py-5" style={{ background: '#fbfcf8' }}>
        <div className="container text-center">
          <div
            className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center"
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              background: '#edf4e5',
              color: '#244c34',
            }}
          >
            <Compass size={28} />
          </div>
          <h1 className="fw-bold mb-2" style={{ fontSize: 34 }}>
            Page not found
          </h1>
          <p className="mx-auto mb-4" style={{ maxWidth: 420, color: '#657568' }}>
            The page you are looking for does not exist or has been moved.
          </p>
          <Link to="/" className="ag-btn-primary">
            <ArrowLeft size={16} /> Return to AgriLoop Home
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default NotFoundPage;
