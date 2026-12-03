import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from './auth';
import { api, sessionToken } from './api';
import { Empty, LoadState, Notice, useData } from './ui';
import { Icon, ImageFallback, Logo, studioImage, studioName } from './Identity';
import StudioEditor from './StudioEditor';

function Photo({ maker, image, alt = '' }) {
  return image ? (
    <img src={studioImage(maker._id, image)} alt={alt} loading="lazy" />
  ) : (
    <ImageFallback name={studioName(maker)} />
  );
}
function DiscoveryCard({ maker, featured }) {
  const s = maker.studio || {};
  return (
    <Link className={'discovery-card' + (featured ? ' featured' : '')} to={'/studios/' + maker._id}>
      <div className="discovery-photo">
        <Photo maker={maker} image={s.cover || s.gallery?.[0]?.image} alt="" />
      </div>
      <div className="discovery-info">
        <Logo maker={maker} />
        <div>
          <span className="craft">{s.category || 'Independent maker'}</span>
          <h2>{studioName(maker)}</h2>
          {s.location && <span className="place">{s.location}</span>}
        </div>
        <span className="circle-arrow">
          <Icon name="external" size={17} />
        </span>
      </div>
      {featured && s.description && <p>{s.description}</p>}
    </Link>
  );
}
export function Explore() {
  const { data, error, refresh } = useData('/studios');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const makers = data || [];
  const cats = [...new Set(makers.map((m) => m.studio?.category).filter(Boolean))].sort();
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = makers.filter((m) => {
    const s = m.studio || {};
    const haystack = [studioName(m), s.category, s.location, s.description].join(' ').toLowerCase();
    return (!category || s.category === category) && words.every((word) => haystack.includes(word));
  });
  const works = matches.flatMap((m) =>
    (m.studio?.gallery || []).slice(0, 2).map((photo) => ({ maker: m, ...photo }))
  );
  const spotlight = matches.length === 3 && !query && !category;
  return (
    <div className="explore">
      <div className="explore-head">
        <div>
          <h1>
            Explore makers<span className="accent-period">.</span>
          </h1>
          <p>Find a studio for the piece you have in mind.</p>
        </div>
        <label className="search">
          <Icon name="search" size={19} />
          <input
            type="search"
            aria-label="Search studios"
            placeholder="Search studios, crafts or places"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {!!cats.length && (
        <div className="filters" aria-label="Studio categories">
          {['', ...cats].map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c || 'All studios'}
            </button>
          ))}
        </div>
      )}
      {!data ? (
        <LoadState error={error} retry={refresh} />
      ) : (
        <>
          <Notice error>{error}</Notice>
          {matches.length ? (
            <div className={'discovery-grid' + (spotlight ? ' editorial' : '')}>
              {matches.map((m, i) => (
                <DiscoveryCard key={m._id} maker={m} featured={spotlight && i === 0} />
              ))}
            </div>
          ) : (
            <Empty title={makers.length ? 'No studios match your search' : 'No studios yet'}>
              {makers.length ? (
                <button
                  onClick={() => {
                    setQuery('');
                    setCategory('');
                  }}
                >
                  Clear filters
                </button>
              ) : (
                'New business accounts appear here as soon as they register.'
              )}
            </Empty>
          )}
          {!!works.length && (
            <section className="work-gallery">
              <h2>From the studios</h2>
              <div className="gallery-strip">
                {works.map((p) => (
                  <Link key={p.image} to={'/studios/' + p.maker._id}>
                    <Photo
                      maker={p.maker}
                      image={p.image}
                      alt={p.caption || 'Work by ' + studioName(p.maker)}
                    />
                    <strong>{p.caption || studioName(p.maker)}</strong>
                    <small>{studioName(p.maker)}</small>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
export function Studio() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: maker, error, refresh } = useData('/studios/' + id);
  const [message, setMessage] = useState('');
  const [share, setShare] = useState(false);
  if (!maker) return <LoadState error={error} retry={refresh} />;
  const s = maker.studio || {};
  const request = '/orders/new?studio=' + id;
  const own = user?.id === id;
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage('Studio link copied.');
    } catch {
      setShare(true);
    }
  }
  return (
    <article className="public-studio">
      <Link to="/" className="back-link">
        <Icon name="back" size={15} />
        Explore makers
      </Link>
      <div className="studio-banner">
        <Photo maker={maker} image={s.cover || s.gallery?.[0]?.image} />
      </div>
      <div className="studio-intro">
        <div>
          <Logo maker={maker} large />
          <span className="craft">{s.category || 'Independent maker'}</span>
          <h1>{studioName(maker)}</h1>
          {s.location && (
            <span className="location">
              <Icon name="location" size={15} />
              {s.location}
            </span>
          )}
        </div>
        <div className="studio-actions">
          {own ? (
            <Link className="primary" to="/profile">
              Edit studio
            </Link>
          ) : (
            user?.role !== 'business' && (
              <Link
                className="primary"
                to={user ? request : '/login'}
                state={user ? undefined : { from: request }}
              >
                Request a custom piece <Icon name="arrow" size={17} />
              </Link>
            )
          )}
          <button className="subtle" onClick={copy}>
            Share studio
          </button>
        </div>
      </div>
      {share && (
        <label>
          Studio link
          <input readOnly value={window.location.href} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <Notice>{message}</Notice>
      {s.description && <p className="studio-description">{s.description}</p>}
      <div className="socials">
        {['instagram', 'facebook', 'whatsapp']
          .filter((k) => s[k])
          .map((k) => (
            <a key={k} href={s[k]} target="_blank" rel="noreferrer">
              {k === 'whatsapp' ? 'WhatsApp' : k[0].toUpperCase() + k.slice(1)}{' '}
              <Icon name="external" size={13} />
            </a>
          ))}
      </div>
      {!!s.gallery?.length && (
        <section className="work-gallery">
          <h2>Selected work</h2>
          <div className="portfolio-grid">
            {s.gallery.map((p) => (
              <figure key={p.image}>
                <Photo maker={maker} image={p.image} alt={p.caption || 'Work by ' + studioName(maker)} />
                {p.caption && <figcaption>{p.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
export function Profile() {
  const { user } = useAuth();
  const [code, setCode] = useState(''),
    [error, setError] = useState('');
  async function invite() {
    try {
      const result = await api('/account/order-code', { method: 'POST' });
      setCode(result.code);
    } catch (e) {
      setError(e.message);
    }
  }
  function exit() {
    sessionToken.clear();
    window.location.replace('/login');
  }
  return (
    <>
      {user.role === 'business' ? (
        <StudioEditor id={user.id} />
      ) : (
        <div className="account-page">
          <h1>Your profile</h1>
          <div className="identity-line">
            <span className="avatar large">{user.name.charAt(0)}</span>
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <details className="disclosure">
            <summary>Receive a request from a maker</summary>
            <p>
              Share your code with a studio you already speak to. You can review their request before
              confirming it.
            </p>
            {code ? (
              <label>
                Your invitation code
                <input readOnly value={code} onFocus={(e) => e.target.select()} />
              </label>
            ) : (
              <button onClick={invite}>Show my code</button>
            )}
            <Notice error>{error}</Notice>
          </details>
        </div>
      )}
      <button className="text-button sign-out" onClick={exit}>
        Sign out
      </button>
    </>
  );
}
