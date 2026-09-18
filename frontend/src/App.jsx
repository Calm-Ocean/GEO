import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NewCampaignPage from './pages/NewCampaignPage';
import PromptSelectionPage from './pages/PromptSelectionPage';
import AnalysisRunPage from './pages/AnalysisRunPage';
import ReportPage from './pages/ReportPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected routes */}
        <Route path="/dashboard" element={
          <ProtectedRoute><DashboardPage /></ProtectedRoute>
        } />
        <Route path="/campaign/new" element={
          <ProtectedRoute><NewCampaignPage /></ProtectedRoute>
        } />
        <Route path="/campaign/:id/prompts" element={
          <ProtectedRoute><PromptSelectionPage /></ProtectedRoute>
        } />
        <Route path="/campaign/:id/run" element={
          <ProtectedRoute><AnalysisRunPage /></ProtectedRoute>
        } />
        <Route path="/campaign/:id/report" element={
          <ProtectedRoute><ReportPage /></ProtectedRoute>
        } />

        {/* Default redirect */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
