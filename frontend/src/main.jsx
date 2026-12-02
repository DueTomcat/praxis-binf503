import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, PrivatePage, useAuth } from './auth';
import Account from './Account';
import './style.css';

function Home() {
  const { user } = useAuth();
  return <main className="home"><h1 id="project-name">Kustomize</h1>
    <p>One place for a custom order, from the first sketch to the finished piece.</p>
    <div className="actions">{user ? <Link className="primary" to="/orders">Open workspace</Link> :
      <><Link className="primary" to="/register">Create an account</Link><Link to="/login">Sign in</Link></>}</div>
  </main>;
}

function Orders() {
  const { user, logout } = useAuth();
  return <main className="account"><h1>My workspace</h1><p>Signed in as {user.businessName || user.name}.</p><button onClick={logout}>Sign out</button></main>;
}

function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/" element={<Home />} /><Route path="/login" element={<Account key="login" />} />
    <Route path="/register" element={<Account key="register" register />} />
    <Route element={<PrivatePage />}><Route path="/orders" element={<Orders />} /><Route path="/dashboard" element={<Navigate to="/orders" replace />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider></BrowserRouter>;
}

createRoot(document.getElementById('root')).render(<App />);
