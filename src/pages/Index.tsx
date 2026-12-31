import { Navigate } from 'react-router-dom';

// The app address opens the app. Login is asked there if needed.
const Index = () => <Navigate to="/dashboard" replace />;
export default Index;
