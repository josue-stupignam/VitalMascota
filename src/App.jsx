import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import ProtectedRoute from './components/auth/ProtectedRoute';
import AuthView from './components/auth/AuthView';
import OnboardingWizard from './components/onboarding/OnboardingWizard';
import DashboardHome from './pages/DashboardHome';
import EmergencyMap from './pages/EmergencyMap';
import MedicalDashboard from './pages/MedicalDashboard';
import PublicEmergencyProfile from './pages/PublicEmergencyProfile';
import SitterView from './pages/SitterView';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';
import ToastContainer from './components/ui/ToastContainer';
import { useAuth } from './context/AuthContext';
import { usePet } from './context/PetContext';
import useTheme from './hooks/useTheme';
import './styles/global.css';

export default function App() {
  const { user } = useAuth();
  const { hasPets, showWizard, setShowWizard } = usePet();
  const { theme, toggleTheme } = useTheme();

  // Mostrar el navbar solo si el usuario está autenticado y tiene mascotas registradas
  const showNavbar = user && hasPets;

  return (
    <div className="app-container">
      {/* Wizard modal globally rendered */}
      {showWizard && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--color-bg)', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <OnboardingWizard onClose={() => setShowWizard(false)} />
        </div>
      )}

      <Routes>
        <Route path="/login" element={<AuthView />} />

        {/* Rutas públicas de emergencia y cuidador (no requieren login) */}
        <Route path="/emergencia/:token" element={<PublicEmergencyProfile />} />
        <Route path="/sitter/:token" element={<SitterView />} />

        {/* Rutas protegidas (requieren login, validado por ProtectedRoute) */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/emergencia"
          element={
            <ProtectedRoute>
              <EmergencyMap />
            </ProtectedRoute>
          }
        />
        <Route
          path="/perfil-medico"
          element={
            <ProtectedRoute>
              <MedicalDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/perfil"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        {/* Raíz y 404 */}
        <Route
          path="/"
          element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
        />
        <Route path="*" element={<NotFound />} />
      </Routes>

      {showNavbar && <Navbar theme={theme} onToggleTheme={toggleTheme} />}
      <ToastContainer />
    </div>
  );
}
