import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

// Public pages
import HomePage from './pages/public/HomePage';
import LoginPage from './pages/public/LoginPage';
import WholesalerRegisterPage from './pages/public/WholesalerRegisterPage';
import RetailerRegisterPage from './pages/public/RetailerRegisterPage';
import WholesalerDetailPage from './pages/public/WholesalerDetailPage';

// Dashboards
import AdminDashboard from './pages/admin/AdminDashboard';
import RetailerDashboard from './pages/retailer/RetailerDashboard';
import WholesalerDashboard from './pages/wholesaler/WholesalerDashboard';

import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register/wholesaler" element={<WholesalerRegisterPage />} />
          <Route path="/register/retailer" element={<RetailerRegisterPage />} />
          <Route path="/wholesaler/:id" element={<WholesalerDetailPage />} />
          
          {/* Dashboard routes - in production these would have auth guards */}
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/retailer/dashboard" element={<RetailerDashboard />} />
          <Route path="/wholesaler/dashboard" element={<WholesalerDashboard />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
