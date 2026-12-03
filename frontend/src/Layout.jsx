import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { Icon } from './Identity';
import { Wordmark } from './ui';

export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const maker = user?.role === 'business';
  const links = maker
    ? [
        ['/orders', 'orders', 'Work queue'],
        ['/profile', 'profile', 'Studio profile'],
      ]
    : [
        ['/', 'explore', 'Explore'],
        ['/orders', 'orders', 'My orders'],
        ['/profile', 'profile', 'Profile'],
      ];
  const nav = links.map(([url, icon, label]) => (
    <NavLink
      key={url}
      end={url === '/'}
      to={url}
      className={({ isActive }) =>
        isActive || (url === '/' && pathname.startsWith('/studios/')) ? 'nav-item selected' : 'nav-item'
      }
    >
      <Icon name={icon} size={18} />
      <span>{label}</span>
    </NavLink>
  ));
  return (
    <div className="app-shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <div className="top-inner">
          <Wordmark home={pathname === '/'} />
          {user && (
            <nav aria-label="Main navigation" className="desktop-nav">
              {nav}
            </nav>
          )}
          {user ? (
            <Link to="/profile" className="account-chip">
              <span className="avatar">{user.name.charAt(0)}</span>
              <span>{user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <div className="guest-nav">
              <Link to="/login">Sign in</Link>
              <Link className="primary compact" to="/register">
                Create an account
              </Link>
            </div>
          )}
        </div>
      </header>
      <main id="content" className="page-body">
        <Outlet />
      </main>
      {user && (
        <nav aria-label="Mobile navigation" className="mobile-nav">
          {nav}
        </nav>
      )}
    </div>
  );
}
