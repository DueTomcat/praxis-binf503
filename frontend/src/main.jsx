import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import '@fontsource-variable/instrument-sans/latin.css';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import { AuthProvider, PrivatePage } from './auth';
import Account from './Account';
import Home from './Home';
import Layout from './Layout';
import { NewOrder, Orders } from './Orders';
import Workspace from './Workspace';
import './style.css';

function OrderPage() { const { id } = useParams(); return <Workspace key={id} id={id} />; }
function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/" element={<Home />} /><Route path="/login" element={<Account key="login" />} />
    <Route path="/register" element={<Account key="register" register />} />
    <Route element={<PrivatePage />}><Route element={<Layout />}>
      <Route path="/orders" element={<Orders />} /><Route path="/orders/new" element={<NewOrder />} />
      <Route path="/orders/:id" element={<OrderPage />} /><Route path="/dashboard" element={<Navigate to="/orders" replace />} />
    </Route></Route>
    <Route path="*" element={<main className="center"><h1>Page not found</h1><Link to="/">Return home</Link></main>} />
  </Routes></AuthProvider></BrowserRouter>;
}

createRoot(document.getElementById('root')).render(<App />);
