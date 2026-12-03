import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { BriefForm } from './Orders';
import { Badge, date, FileForm, LoadState, Notice, orderNumber, otherParty, Panel, PrivateImage, SpecList, useData } from './ui';
import Quotations from './Quotations';
import Designs from './Designs';
import { Changes, Production } from './Progress';

const tabs = { brief: 'Brief', quotations: 'Quotations', designs: 'Designs', production: 'Production', changes: 'Changes' };
function nextAction(order, designs, business) {
  if (order.pendingChange) return ['changes', business ? 'Review the requested specification change.' : 'The business is reviewing your specification change.'];
  switch (order.status) {
    case 'draft': return ['brief', 'Finish your brief and submit it to the business.'];
    case 'submitted': return ['quotations', business ? 'Prepare a quotation for the customer.' : 'Your brief is with the business for a quotation.'];
    case 'quoted': return ['quotations', business ? 'The customer is choosing a quotation option.' : 'Compare the options and respond to the quotation.'];
    case 'design_review': {
      const pending = designs.some(d => d.revision === order.revision && d.status === 'pending');
      if (pending) return ['designs', business ? 'The customer is reviewing the latest design.' : 'Review the latest design and leave a decision.'];
      return ['designs', business ? 'Upload a design for the customer to review.' : 'The business is preparing your design preview.'];
    }
    case 'ready': return ['production', business ? 'Plan the steps and start production.' : 'Your approvals are in. The business can begin production.'];
    case 'in_progress': return ['production', business ? 'Update the steps as work is finished.' : 'Follow the work in the production checklist.'];
    default: return ['production', 'Every production step is complete.'];
  }
}
function Timeline({ order }) {
  const items = [['Request submitted', !!order.submittedAt], ['Quotation accepted', !!order.acceptedQuote],
    ['Design approved', !!order.approvedDesign], ['Production started', !!order.startedAt], ['Order completed', !!order.completedAt]];
  return <aside className="timeline"><h2>Order progress</h2><ol>{items.map(([label,done]) =>
    <li key={label} className={done ? 'done' : ''}><i aria-hidden="true">{done ? '✓' : ''}</i>{label}<span className="sr-only">{done ? ', finished' : ', pending'}</span></li>)}</ol>
    <div className="timeline-foot">Brief revision <strong>{order.revision}</strong></div></aside>;
}
function Brief({ ctx }) {
  const { order, business, act, upload, busy, base } = ctx;
  const [editing, setEditing] = useState(false);
  const draft = !business && order.status === 'draft';
  return <><Panel title="Order brief" action={draft && !editing && <button onClick={() => setEditing(true)}>Edit brief</button>}>
    {editing && draft ? <BriefForm order={order} busy={busy} onCancel={() => setEditing(false)} onSave={async data => {
      if (await act('', 'PATCH', data, 'Brief saved.')) setEditing(false);
    }} /> : <><dl className="brief-meta"><div><dt>Quantity</dt><dd>{order.quantity}</dd></div><div><dt>Customer</dt><dd>{order.customer.name}</dd></div><div><dt>Business</dt><dd>{order.business.businessName || order.business.name}</dd></div></dl>
      {order.description && <p className="prewrap">{order.description}</p>}
      <h3>Specifications</h3><SpecList rows={order.specifications} /></>}
    </Panel><Panel title="Reference images">{order.referenceFiles.length ? <div className="references">{order.referenceFiles.map(f =>
      <figure key={f._id}><PrivateImage path={base + '/files/' + f._id} alt={f.filename} /><figcaption>{f.filename}
        {draft && <button className="text-button" disabled={busy} onClick={() => act('/references/' + f._id, 'DELETE', null, 'Reference removed.')}>Remove</button>}</figcaption></figure>)}</div> :
      <p className="muted">No reference images attached.</p>}
      {draft && order.referenceFiles.length < 5 && <FileForm label="Reference image" busy={busy} onUpload={file => upload('/references', file, 'Reference added.')} />}
    </Panel>{draft && !editing && <div className="actions split"><button className="primary" disabled={busy} onClick={() => act('/submit', 'POST', null, 'Order submitted to the business.')}>Submit order</button>
      <button disabled={busy} className="text-button destructive" onClick={() => { if (window.confirm('Delete this draft and its reference images?')) ctx.remove(); }}>Delete draft</button></div>}</>;
}

export default function Workspace({ id }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const base = '/orders/' + id;
  const { data, error, refresh } = useData(base);
  const [params, setParams] = useSearchParams();
  const active = Object.hasOwn(tabs, params.get('tab')) ? params.get('tab') : 'brief';
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const changeTab = tab => { setParams(tab === 'brief' ? {} : { tab }); setNotice(null); };
  async function act(suffix, method, body, message, headers = {}) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setNotice(null);
    try {
      await api(base + suffix, { method, body, headers: { 'If-Match': String(data.order.__v), ...headers } });
      if (method === 'DELETE' && !suffix) { navigate('/orders', { replace: true }); return true; }
      await refresh();
      setNotice({ message });
      return true;
    } catch (e) {
      setNotice({ error: true, message: e.message });
      if (e.status === 409) await refresh();
      return false;
    } finally { lock.current = false; setBusy(false); }
  }
  if (!data) return <><div className="crumb"><Link to="/orders">Orders</Link></div><LoadState error={error} retry={refresh} /></>;
  const { order, quotes, designs, changes } = data;
  const business = user.role === 'business';
  const [section, action] = nextAction(order, designs, business);
  const ctx = { order, quotes, designs, changes, business, act, busy, base,
    upload: (url,file,msg) => act(url, 'POST', file, msg, { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) }),
    remove: () => act('', 'DELETE') };
  const panels = { brief: Brief, quotations: Quotations, designs: Designs, production: Production, changes: Changes };
  const Active = panels[active];
  return <><div className="crumb"><Link to="/orders">Orders</Link><span>/</span><span className="mono">#{orderNumber(id)}</span></div>
    <div className="page-head"><div><div className="title-meta"><Badge value={order.pendingChange ? 'change_pending' : order.status} /><span>Revision {order.revision}</span></div>
      <h1>{order.title}</h1><p>{otherParty(order, user.role)} <span className="dot">·</span> Opened {date(order.createdAt)}</p></div></div>
    <div className={'next-action' + (order.completedAt ? ' finished' : '')}><div><strong>{order.completedAt ? 'Completed' : 'Next step'}</strong><p>{action}</p></div>
      {active !== section && <button onClick={() => changeTab(section)}>View {tabs[section].toLowerCase()} <span aria-hidden="true">→</span></button>}</div>
    <nav className="tabs" aria-label="Order sections">{Object.entries(tabs).map(([key,label]) => <button key={key} aria-label={label} aria-describedby={key === 'changes' && order.pendingChange ? 'pending-change-note' : undefined} aria-current={key === active ? 'page' : undefined} onClick={() => changeTab(key)}>{label}{key === 'changes' && order.pendingChange && <><i aria-hidden="true" /><span id="pending-change-note" className="sr-only">Specification change awaiting a decision.</span></>}</button>)}</nav>
    <div className="workspace-grid"><div className="work-body"><Notice error>{error}</Notice><Notice error={notice?.error}>{notice?.message}</Notice><Active ctx={ctx} /></div><Timeline order={order} /></div>
  </>;
}
