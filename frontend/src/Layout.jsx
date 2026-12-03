import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { Wordmark } from './ui';

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const view = new URLSearchParams(location.search).get('view') || 'all';
  const current = location.pathname === '/orders' ? view : '';
  const studio = user.role === 'business';
  const destinations = [['all', 'All orders', '≡'], [studio ? 'production' : 'draft', studio ? 'In production' : 'Draft orders', studio ? '◷' : '◇'], ['completed', 'Completed', '✓']];
  return <div className="shell"><a className="skip" href="#content">Skip to content</a>
    <aside className="sidebar"><Wordmark light /><div className="rail-group"><span className="rail-label">{studio ? 'Business workspace' : 'Customer workspace'}</span>
      <nav aria-label="Workspace">{destinations.map(([value,label,icon]) => <Link key={value} to={'/orders' + (value === 'all' ? '' : '?view=' + value)} aria-current={current === value ? 'page' : undefined}>
        <span aria-hidden="true" className="nav-symbol">{icon}</span>{label}</Link>)}</nav></div>
      <div className="profile"><span className="avatar" aria-hidden="true">{(user.businessName || user.name).charAt(0).toUpperCase()}</span>
        <div><strong>{user.businessName || user.name}</strong><button className="signout" onClick={logout}>Sign out</button></div></div>
    </aside><main className="canvas" id="content"><Outlet /></main></div>;
}
