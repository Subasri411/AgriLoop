import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/authContextObject';
import { getRoleHomePath, normalizeRole } from '../../utils/roleUtils';

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const currentRole = normalizeRole(user.role);
    const permitted = allowedRoles.map(normalizeRole).includes(currentRole);
    if (!permitted) {
      return <Navigate to={getRoleHomePath(currentRole)} replace />;
    }
  }

  return children;
}

export default ProtectedRoute;
