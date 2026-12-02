import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './auth';
import { Wordmark } from './ui';

export default function Home() {
  const { user } = useAuth();
  return <div className="public-page"><header className="public-header"><Wordmark home />
    <Link className="quiet-link" to={user ? '/orders' : '/login'}>{user ? 'My workspace' : 'Sign in'} <span aria-hidden="true">↗</span></Link>
  </header><main className="landing">
    <section className="hero"><div className="hero-copy"><h1>A workspace for<br /><em>custom orders.</em></h1>
      <p>Agree on the brief, review designs and follow production with the person making your order.</p>
      <Link className="primary" to={user ? '/orders' : '/register'}>{user ? 'Open workspace' : 'Create an account'} <span aria-hidden="true">→</span></Link></div>
      <figure className="cover"><img src="/oak-bench.webp" alt="A handmade oak bench with slab legs and an oiled finish" width="1448" height="1086" /></figure>
    </section><div className="landing-notes">
      <section><h2>Brief & quotation</h2><p>Record the specifications and choose a price and lead time.</p></section>
      <section><h2>Design approval</h2><p>Pin feedback to the preview and approve the exact version.</p></section>
      <section><h2>Production</h2><p>See which steps the workshop has finished and what comes next.</p></section>
    </div></main></div>;
}
