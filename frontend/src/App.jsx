import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BranchProvider } from './context/BranchContext';
import { ToastProvider } from './context/ToastContext';
import PublicLayout from './components/PublicLayout';
import DoctorLayout from './components/DoctorLayout';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import PatientHomePage from './pages/PatientHomePage';
import DoctorsPage from './pages/DoctorsPage';
import DoctorDetailPage from './pages/DoctorDetailPage';
import AppointmentPaymentPage from './pages/AppointmentPaymentPage';
import LoginPage from './pages/LoginPage';
import DoctorLoginPage from './pages/DoctorLoginPage';
import AdminLoginPage from './pages/AdminLoginPage';
import PatientsPage from './pages/PatientsPage';
import AppointmentsPage from './pages/AppointmentsPage';
import QueuePage from './pages/QueuePage';
import DiagnosticsPage from './pages/DiagnosticsPage';
import BillingPage from './pages/BillingPage';
import ManagementPage from './pages/ManagementPage';
import AuditLogsPage from './pages/AuditLogsPage';
import { Spinner } from './components/ui/Primitives';

/**
 * Strict 3-Portal Guards:
 * - Admin (verified with Security Key) can access Admin, Doctor, AND Patient panels.
 * - Doctor can ONLY access Doctor panel (never Admin!).
 * - Patient can ONLY access Patient panel (never Doctor or Admin!).
 */
function AdminGuard({ children }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <Spinner label="Verifying Admin security session..." />;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) return <Navigate to={user.role === 'doctor' ? '/doctor' : '/portal'} replace />;
  return children;
}

function DoctorGuard({ children }) {
  const { user, loading, isAdmin, isDoctor } = useAuth();
  if (loading) return <Spinner label="Verifying Doctor session..." />;
  if (!user) return <Navigate to="/doctor/login" replace />;
  if (!isDoctor && !isAdmin) return <Navigate to="/portal" replace />;
  return children;
}

function RoleRedirect() {
  const { user, isAdmin, isDoctor } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isDoctor) return <Navigate to="/doctor" replace />;
  return <Navigate to="/portal" replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BranchProvider>
          <BrowserRouter>
            <Routes>
              {/* 3 Separate Dedicated Authentication Pages */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/doctor/login" element={<DoctorLoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* 1. PATIENT PANEL (Default public & patient-only experience) */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/portal" element={<PatientHomePage />} />
                <Route path="/doctors" element={<DoctorsPage />} />
                <Route path="/doctors/:id" element={<DoctorDetailPage />} />
                <Route path="/book/:id" element={<AppointmentPaymentPage />} />
                <Route
                  path="/queue"
                  element={
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                      <QueuePage />
                    </div>
                  }
                />
              </Route>

              {/* 2. DOCTOR PANEL (Strictly Doctor + Admin) */}
              <Route
                path="/doctor"
                element={
                  <DoctorGuard>
                    <DoctorLayout />
                  </DoctorGuard>
                }
              >
                <Route index element={<QueuePage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="patients" element={<PatientsPage />} />
                <Route path="diagnostics" element={<DiagnosticsPage />} />
              </Route>

              {/* 3. HIGH-SECURITY ADMIN PANEL (Strictly Admin with verified Security Key) */}
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <Layout />
                  </AdminGuard>
                }
              >
                <Route index element={<ManagementPage />} />
                <Route path="patients" element={<PatientsPage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="queue" element={<QueuePage />} />
                <Route path="diagnostics" element={<DiagnosticsPage />} />
                <Route path="billing" element={<BillingPage />} />
                <Route path="audit" element={<AuditLogsPage />} />
              </Route>

              {/* Legacy routes redirect cleanly to the user's authorized panel */}
              <Route path="/management" element={<RoleRedirect />} />
              <Route path="/patients" element={<RoleRedirect />} />
              <Route path="/appointments" element={<RoleRedirect />} />
              <Route path="/diagnostics" element={<RoleRedirect />} />
              <Route path="/billing" element={<RoleRedirect />} />
              <Route path="/audit" element={<RoleRedirect />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </BranchProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
