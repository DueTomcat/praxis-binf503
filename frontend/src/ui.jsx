import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';

export function Wordmark({ home = false, light = false }) {
  return <Link to="/" aria-label="Kustomize home" className={'wordmark' + (light ? ' light' : '')}>
    <span className="mark" aria-hidden="true"><i /></span><span id={home ? 'project-name' : undefined}>Kustomize</span>
  </Link>;
}

const names = { change_pending: 'Change under review', draft: 'Draft', submitted: 'Submitted', quoted: 'Quote available', design_review: 'Design review',
  ready: 'Ready for production', in_progress: 'In production', completed: 'Completed', sent: 'Sent', accepted: 'Accepted',
  rejected: 'Declined', approved: 'Approved', pending: 'Awaiting review', changes_requested: 'Revision requested' };
export function Badge({ value }) {
  return <span className={'badge s-' + value}><i aria-hidden="true" />{names[value] || value}</span>;
}
export function Notice({ error, children }) {
  return children ? <p role={error ? 'alert' : 'status'} className={'notice' + (error ? ' danger' : '')}>{children}</p> : null;
}
export function Empty({ title, children }) {
  return <div className="empty"><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
export function Panel({ title, children, action }) {
  return <section className="panel"><div className="section-head"><h2>{title}</h2>{action}</div>{children}</section>;
}
export const money = value => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EGP', maximumFractionDigits: 2 }).format(value);
export const date = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
export const orderNumber = id => id.slice(-6).toUpperCase();
export const otherParty = (order, role) => role === 'business' ? order.customer.name : order.business.businessName || order.business.name;

export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const ticket = ++sequence.current;
    try {
      const value = await api(path);
      if (ticket === sequence.current) { setData(value); setError(''); }
      return value;
    } catch (e) {
      if (ticket === sequence.current) setError(e.message);
    }
  }, [path]);
  useEffect(() => {
    setData(null);
    setError('');
    refresh();
    const visible = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(visible, 15000);
    window.addEventListener('focus', visible);
    return () => { clearInterval(timer); window.removeEventListener('focus', visible); sequence.current++; };
  }, [refresh]);
  return { data, error, refresh };
}
export function LoadState({ error, retry }) {
  return error ? <div><Notice error>{error}</Notice><button onClick={retry}>Retry</button></div> : <p role="status" className="muted">Loading…</p>;
}

export function SpecFields({ rows, setRows }) {
  function update(index, field, value) {
    setRows(rows.map((r, n) => n === index ? { ...r, [field]: value } : r));
  }
  return <fieldset className="spec-fields"><legend>Specifications</legend>
    {rows.map((row, i) => <div key={i} className="spec-row">
      <label>{i === 0 && <span aria-hidden="true">Specification</span>}<input aria-label={'Specification ' + (i + 1) + ' name'} placeholder="e.g. Finish" required maxLength="60" value={row.name} onChange={e => update(i, 'name', e.target.value)} /></label>
      <label>{i === 0 && <span aria-hidden="true">Value</span>}<input aria-label={'Specification ' + (i + 1) + ' value'} placeholder="e.g. Natural oak" required maxLength="300" value={row.value} onChange={e => update(i, 'value', e.target.value)} /></label>
      <button type="button" className="icon-button" aria-label={'Remove specification ' + (i + 1)} onClick={() => setRows(rows.filter((_, n) => n !== i))}>×</button>
    </div>)}
    {rows.length < 25 && <button className="text-button" type="button" onClick={() => setRows([...rows, { name: '', value: '' }])}>+ Add specification</button>}
  </fieldset>;
}
export function SpecList({ rows }) {
  if (!rows.length) return <p className="muted">No specifications.</p>;
  return <dl className="spec-list">{rows.map((r,i) => <div key={i}><dt>{r.name}</dt><dd>{r.value}</dd></div>)}</dl>;
}

export function FileForm({ onUpload, label, busy }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (!file || busy) return;
    const form = event.currentTarget;
    if (await onUpload(file)) { setFile(null); form.reset(); }
  }
  return <form onSubmit={submit} className="upload-form">
    <label>{label}<input type="file" accept="image/png,image/jpeg,image/webp" required onChange={event => {
      const picked = event.target.files[0];
      setError(picked?.size > 3 * 1024 * 1024 ? 'Choose an image no larger than 3 MB.' : '');
      setFile(picked);
    }} /></label>
    <small>JPEG, PNG or WebP · up to 3 MB</small><Notice error>{error}</Notice>
    <button disabled={!file || !!error || busy}>{busy ? 'Saving…' : 'Upload image'}</button>
  </form>;
}

export function PrivateImage({ path, alt, onLoad, className }) {
  const [image, setImage] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let url;
    setImage(null); setError(false);
    api(path, { blob: true }).then(blob => {
      if (active) { url = URL.createObjectURL(blob); setImage(url); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  if (!image) return <span className="image-wait" role="status">{error ? 'Image unavailable.' : 'Loading image…'}</span>;
  return <img className={className} onLoad={onLoad} src={image} alt={alt} draggable="false" />;
}
