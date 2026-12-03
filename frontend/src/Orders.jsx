import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './auth';
import { api } from './api';
import { Badge, date, Empty, LoadState, Notice, orderNumber, otherParty, SpecFields, useData } from './ui';

export function Orders() {
  const { user } = useAuth();
  const { data, error, refresh } = useData('/orders');
  const [query, setQuery] = useState('');
  const [params] = useSearchParams();
  const view = params.get('view');
  const business = user.role === 'business';
  const statuses = { production: 'in_progress', draft: 'draft', completed: 'completed' };
  const title = { production: 'In production', draft: 'Draft orders', completed: 'Completed orders' }[view] || 'All orders';
  const rows = (data || []).filter(o => (!statuses[view] || o.status === statuses[view]) &&
    (o.title + ' ' + otherParty(o, user.role) + ' ' + orderNumber(o._id)).toLowerCase().includes(query.toLowerCase()));
  return <><div className="crumb">Workspace <span>/</span> Orders</div><div className="page-head"><div><h1>{title}</h1>
    <p>{business ? 'Requests and work in progress at your business.' : 'Your requests, approvals and finished orders.'}</p></div>
    {!business && <Link className="primary" to="/orders/new">+ New order</Link>}</div>
    <div className="register-toolbar"><label className="search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search orders" placeholder={business ? 'Search orders or customers' : 'Search orders or businesses'} value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <span>{rows.length} {rows.length === 1 ? 'order' : 'orders'}</span></div>
    {!data ? <LoadState error={error} retry={refresh} /> : <><Notice error>{error}</Notice>
      {!rows.length ? <Empty title={query ? 'No matching orders' : view ? 'No orders here yet' : 'Your order register is empty'}>{query ? 'Try another title or name.' : business ? 'Submitted requests from customers will appear here.' : 'Create a draft when you have a piece in mind.'}</Empty> :
      <div className="order-list"><div className="order-row list-head"><span>Order</span><span>{business ? 'Customer' : 'Business'}</span><span>Status</span><span>Updated</span></div>
      {rows.map(o => <Link className="order-row" key={o._id} to={'/orders/' + o._id}><span className="order-cell"><small>#{orderNumber(o._id)}</small><strong>{o.title}</strong></span>
        <span className="party">{otherParty(o,user.role)}</span><span><Badge value={o.pendingChange ? 'change_pending' : o.status} /></span><time>{date(o.updatedAt)}</time></Link>)}</div>}</>}
  </>;
}

export function BriefForm({ order, onSave, onCancel, busy }) {
  const { data: businesses, error, refresh } = useData('/businesses');
  const [rows, setRows] = useState(order?.specifications || []);
  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    await onSave({ ...fields, quantity: Number(fields.quantity), specifications: rows });
  }
  if (!businesses) return <LoadState error={error} retry={refresh} />;
  if (!businesses.length) return <Empty title="No businesses have registered yet">A maker can register a business account to receive requests. Their business will appear here.</Empty>;
  return <form className="stack brief-form" onSubmit={submit}>
    <label>Order title<input name="title" required maxLength="100" defaultValue={order?.title} placeholder="e.g. Oak entry bench" /></label>
    <div className="form-pair"><label>Business<select aria-label="Business" name="business" required defaultValue={order?.business?._id || ''}><option value="" disabled>Select a business</option>
      {businesses.map(b => <option key={b._id} value={b._id}>{b.businessName || b.name}</option>)}</select></label>
      <label>Quantity<input name="quantity" type="number" min="1" max="100000" required defaultValue={order?.quantity || 1} /></label></div>
    <label>Description <span className="optional">Optional</span><textarea name="description" rows="3" maxLength="2500" defaultValue={order?.description} placeholder="What would you like made?" /></label>
    <SpecFields rows={rows} setRows={setRows} />
    <div className="actions"><button className="primary" disabled={busy}>{busy ? 'Saving…' : order ? 'Save brief' : 'Create draft'}</button>
      <button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}

export function NewOrder() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());
  if (user.role !== 'customer') return <Empty title="Customers create order requests"><Link to="/orders">Back to orders</Link></Empty>;
  async function save(body) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api('/orders', { method: 'POST', body, headers: { 'Idempotency-Key': key.current } });
      navigate('/orders/' + result.id);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <><div className="crumb"><Link to="/orders">Orders</Link><span>/</span>New order</div>
    <div className="page-head"><div><h1>New order</h1><p>Start with a brief. Add reference images before sending it to the business.</p></div></div>
    <section className="form-sheet"><Notice error>{error}</Notice><BriefForm busy={busy} onSave={save} onCancel={() => navigate('/orders')} /></section></>;
}
