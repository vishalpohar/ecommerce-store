import { Navigate } from "react-router-dom";
import { useAuthProfile } from "../queries/userQueries";

const ProtectedRoute = ({ children, sellerOnly = false }) => {
  const {data: user} = useAuthProfile();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (sellerOnly && user.role !== "seller") {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtectedRoute;
