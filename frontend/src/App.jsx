import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ROLES } from './utils/roleUtils';
import ProtectedRoute from './components/common/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FarmerDashboard from './pages/FarmerDashboard';
import IndustryDashboard from './pages/IndustryDashboard';
import CollectorDashboard from './pages/CollectorDashboard';
import NotFoundPage from './pages/NotFoundPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/farmer"
          element={
            <ProtectedRoute allowedRoles={[ROLES.FARMER]}>
              <FarmerDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/industry"
          element={
            <ProtectedRoute allowedRoles={[ROLES.INDUSTRY]}>
              <IndustryDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/collector"
          element={
            <ProtectedRoute allowedRoles={[ROLES.COLLECTOR]}>
              <CollectorDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
