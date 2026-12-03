import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import '@fontsource-variable/instrument-sans';
import { AuthProvider, PrivatePage, useAuth } from './auth';
import Account from './Account';
import { Explore, Studio, Profile } from './Studios';
import Layout from './Layout';
import { NewOrder, Orders } from './Orders';
import Workspace from './Workspace';
import './style.css';

function OrderPage() {
  const { id } = useParams();
  return <Workspace key={id} id={id} />;
}
function Dashboard() {
  const { user } = useAuth();
  return <Navigate to={user.role === 'business' ? '/orders' : '/'} replace />;
}
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Account key="login" />} />
          <Route path="/register" element={<Account key="register" register />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Explore />} />
            <Route path="/studios/:id" element={<Studio />} />
            <Route element={<PrivatePage />}>
              <Route path="/orders" element={<Orders />} />
              <Route path="/orders/new" element={<NewOrder />} />
              <Route path="/orders/:id" element={<OrderPage />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/dashboard" element={<Dashboard />} />
            </Route>
            <Route
              path="*"
              element={
                <section className="empty">
                  <h1>Page not found</h1>
                  <Link to="/">Explore makers</Link>
                </section>
              }
            />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
createRoot(document.getElementById('root')).render(<App />);
