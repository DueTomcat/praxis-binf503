import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { useData, Wordmark } from './ui';
import { studioImage } from './Identity';

export default function Account({ register = false }) {
  const { user, signIn } = useAuth();
  const { data: makers } = useData('/studios');
  const photos = (makers || []).filter((m) => m.studio?.cover).slice(0, 3);
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState('customer');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user)
    return <Navigate to={location.state?.from || (user.role === 'business' ? '/orders' : '/')} replace />;
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (register) values.role = role;
    try {
      const data = await api('/auth/' + (register ? 'register' : 'login'), { method: 'POST', body: values });
      signIn(data);
      navigate(location.state?.from || (data.user.role === 'business' ? '/orders' : '/'), { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="public-page">
      <header className="public-header">
        <Wordmark />
        <Link className="quiet-link" to="/">
          Back to home
        </Link>
      </header>
      <main className={photos.length ? 'account-shell' : 'account-shell plain'}>
        <div className="account">
          <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
          <p>{register ? 'Order from a maker or open your own studio.' : 'Sign in to Kustomize.'}</p>
          <form onSubmit={submit} className="stack">
            {register && (
              <>
                <fieldset>
                  <legend>Account type</legend>
                  <div className="choices">
                    {['customer', 'business'].map((value) => (
                      <label key={value}>
                        <input
                          type="radio"
                          name="role"
                          value={value}
                          checked={role === value}
                          onChange={() => setRole(value)}
                        />
                        {value === 'customer' ? 'Customer' : 'Business'}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>
                  Your name
                  <input autoComplete="name" name="name" maxLength="80" required />
                </label>
                {role === 'business' && (
                  <label>
                    Business name
                    <input autoComplete="organization" name="businessName" maxLength="100" required />
                  </label>
                )}
              </>
            )}
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" maxLength="254" required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                required
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p>
            {register ? 'Already have an account? ' : 'New to Kustomize? '}
            <Link to={register ? '/login' : '/register'} state={location.state}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
        {photos.length > 0 && (
          <div className={'account-art count-' + photos.length} aria-hidden="true">
            {photos.map((m) => (
              <img key={m._id} src={studioImage(m._id, m.studio.cover)} alt="" />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
