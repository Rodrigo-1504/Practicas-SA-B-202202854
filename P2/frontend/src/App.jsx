import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Register from './pages/Register';
import Login from './pages/Login';
import Confirmation from './pages/Confirmation';
import ProtectedResource from './pages/ProtectedResource';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/login" element={<Login />} />

          <Route
            path="/confirmacion"
            element={
              <ProtectedRoute>
                <Confirmation />
              </ProtectedRoute>
            }
          />

          <Route
            path="/route1"
            element={
              <ProtectedRoute allowedRoles={['Admin']}>
                <ProtectedResource routeName="route1" title="Ruta 1 (solo Admin)" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/route2"
            element={
              <ProtectedRoute allowedRoles={['Admin', 'Cliente']}>
                <ProtectedResource routeName="route2" title="Ruta 2 (Admin y Cliente)" />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
