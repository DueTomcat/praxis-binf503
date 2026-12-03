import React, { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { Empty, LoadState, Notice, PrivateImage, SpecFields, useData } from './ui';
import { Icon, ImageFallback, MakerLink, ProgressTrack, studioName } from './Identity';
import { orderStage } from './stage';

function OrderCard({ order }) {
  const stage = orderStage(order),
    path = '/orders/' + order._id;
  return (
    <article className="order-widget">
      <Link to={path} className="order-picture" aria-label={'Open ' + order.title}>
        {order.previewFile ? (
          <PrivateImage path={path + '/files/' + order.previewFile} alt={order.title} />
        ) : (
          <ImageFallback name={order.title} maker={order.business} />
        )}
      </Link>
      <div className="widget-body">
        <MakerLink maker={order.business} />
        <h2>
          <Link to={path}>{order.title}</Link>
        </h2>
        <p className={'order-message' + (stage.attention ? ' attention' : '')}>
          <i aria-hidden="true" />
          {stage.title}
        </p>
        <ProgressTrack stage={stage} />
        {order.status === 'in_progress' && (
          <small>
            {order.stepsDone} of {order.stepCount} making steps complete
          </small>
        )}
        <Link
          className={stage.attention ? 'primary widget-action' : 'widget-action quiet-action'}
          to={order.status === 'submitted' && !order.pendingChange ? path + '?tab=brief' : path}
        >
          {stage.action}
          <Icon name="arrow" size={16} />
        </Link>
      </div>
    </article>
  );
}
function Queue({ orders }) {
  const [search, setSearch] = useState('');
  const rows = orders.filter((o) =>
    (o.title + ' ' + o.customer.name).toLowerCase().includes(search.trim().toLowerCase())
  );
  const groups = [
    ['Needs attention', (o) => orderStage(o, true).attention],
    ['In the making', (o) => o.status === 'in_progress'],
    [
      'Waiting on the customer',
      (o) => !orderStage(o, true).attention && !['in_progress', 'completed'].includes(o.status),
    ],
    ['Completed', (o) => o.status === 'completed'],
  ];
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Work queue</h1>
          <p>Your next actions, grouped by what needs doing.</p>
        </div>
        <Link className="primary" to="/orders/new">
          Start a request <Icon name="arrow" size={16} />
        </Link>
      </div>
      <label className="search queue-search">
        <Icon name="search" size={18} />
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Search orders or customers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {!rows.length && (
        <Empty title={search ? 'No matching orders' : 'Your queue is clear'}>
          {search ? 'Try a different name.' : 'New requests from your studio page will appear here.'}
        </Empty>
      )}
      {groups.map(([title, filter]) => {
        const group = rows.filter(filter);
        if (!group.length) return null;
        const content = group.map((o) => {
          const stage = orderStage(o, true);
          return (
            <Link className="queue-row" key={o._id} to={'/orders/' + o._id}>
              <span className="queue-image">
                {o.previewFile ? (
                  <PrivateImage path={'/orders/' + o._id + '/files/' + o.previewFile} alt="" />
                ) : (
                  <Icon name="bag" />
                )}
              </span>
              <span className="queue-name">
                <strong>{o.title}</strong>
                <small>{o.customer.name}</small>
              </span>
              <span className="queue-task">{stage.title}</span>
              <Icon name="arrow" size={16} />
            </Link>
          );
        });
        return title === 'Completed' ? (
          <details className="queue-group disclosure" key={title}>
            <summary>Completed ({group.length})</summary>
            {content}
          </details>
        ) : (
          <section className="queue-group" key={title}>
            <h2>
              {title} <small>{group.length}</small>
            </h2>
            {content}
          </section>
        );
      })}
    </>
  );
}
export function Orders() {
  const { user } = useAuth();
  const { data, error, refresh } = useData('/orders');
  const [filter, setFilter] = useState('All');
  if (!data) return <LoadState error={error} retry={refresh} />;
  if (user.role === 'business')
    return (
      <>
        <Notice error>{error}</Notice>
        <Queue orders={data} />
      </>
    );
  const priority = (o) => (orderStage(o).attention ? 0 : o.status === 'completed' ? 2 : 1);
  const rows = data
    .filter(
      (o) => filter === 'All' || (filter === 'Active' ? o.status !== 'completed' : o.status === 'completed')
    )
    .sort((first, second) => priority(first) - priority(second));
  return (
    <div className="customer-orders">
      <div className="page-head">
        <div>
          <h1>My orders</h1>
          <p>Your custom pieces, from first request to finishing touches.</p>
        </div>
        <Link className="subtle" to="/">
          Explore makers <Icon name="arrow" size={15} />
        </Link>
      </div>
      <div className="filters">
        {['All', 'Active', 'Completed'].map((v) => (
          <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)}>
            {v}
          </button>
        ))}
      </div>
      <Notice error>{error}</Notice>
      {rows.length ? (
        <div className="widget-grid">
          {rows.map((o) => (
            <OrderCard key={o._id} order={o} />
          ))}
        </div>
      ) : (
        <Empty title={filter === 'Completed' ? 'No finished orders yet' : 'No orders here yet'}>
          <Link to="/">Explore studios to start a custom piece</Link>
        </Empty>
      )}
    </div>
  );
}

export function BriefForm({ order, maker, onSave, onCancel, busy, business = false, customers = [] }) {
  const [rows, setRows] = useState(order?.specifications || []);
  const [files, setFiles] = useState([]),
    [fileError, setFileError] = useState('');
  const [customer, setCustomer] = useState(customers.length ? customers[0]._id : '');
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const intent = e.nativeEvent.submitter?.value || 'send';
    onSave({ ...data, quantity: Number(data.quantity || 1), specifications: rows }, files, intent);
  }
  return (
    <form className="stack brief-form" onSubmit={submit}>
      {maker && <MakerLink maker={maker} />}
      {business && (
        <fieldset>
          <legend>Who is this for?</legend>
          {customers.length > 0 && (
            <label>
              Returning customer
              <select name="customer" value={customer} onChange={(e) => setCustomer(e.target.value)}>
                <option value="">Use a customer's invitation code</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!customer && (
            <label>
              Customer invitation code
              <input name="customerCode" required autoComplete="off" />
              <small>The customer can copy this from their profile.</small>
            </label>
          )}
        </fieldset>
      )}
      <label>
        What would you like made?
        <input
          name="title"
          required
          maxLength="100"
          defaultValue={order?.title}
          placeholder="e.g. An embroidered hoodie"
        />
      </label>
      <label>
        Details <small>Optional</small>
        <textarea
          name="description"
          rows="3"
          maxLength="2500"
          defaultValue={order?.description}
          placeholder="Tell the maker what you have in mind."
        />
      </label>
      {!business && !order && (
        <label>
          Reference images <small>Optional</small>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const chosen = Array.from(e.target.files);
              const invalid =
                chosen.length > 5 ||
                chosen.some(
                  (f) =>
                    f.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
                );
              setFileError(
                invalid ? 'Choose up to five JPEG, PNG or WebP images, each no larger than 3 MB.' : ''
              );
              setFiles(invalid ? [] : chosen);
            }}
          />
        </label>
      )}
      <Notice error>{fileError}</Notice>
      <details
        className="disclosure"
        open={order && (order.quantity > 1 || rows.length > 0) ? true : undefined}
      >
        <summary>Quantity and specifications</summary>
        <label>
          Quantity
          <input
            name="quantity"
            type="number"
            min="1"
            max="100000"
            defaultValue={order?.quantity || 1}
            required
          />
        </label>
        <SpecFields rows={rows} setRows={setRows} />
      </details>
      <div className="actions">
        <button className="primary" type="submit" value="send" disabled={busy || !!fileError}>
          {busy ? 'Saving…' : order ? 'Save brief' : business ? 'Send to customer' : 'Send request'}
        </button>
        {!order && !business && (
          <button type="submit" value="draft" disabled={busy || !!fileError}>
            Save draft
          </button>
        )}
        <button className="text-button" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function RequestForm({ maker, business, customers }) {
  const navigate = useNavigate(),
    key = useRef(crypto.randomUUID()),
    working = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(fields, files, intent) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    let id;
    try {
      const result = await api(business ? '/orders/from-business' : '/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': key.current },
        body: business ? fields : { ...fields, business: maker._id },
      });
      id = result.id;
      const path = '/orders/' + id;
      for (const file of files)
        await api(path + '/references', {
          method: 'POST',
          body: file,
          headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
        });
      if (!business && intent === 'send') await api(path + '/submit', { method: 'POST' });
      navigate(path, { replace: true });
    } catch (e) {
      if (id)
        navigate('/orders/' + id + '?tab=brief', {
          replace: true,
          state: {
            notice: 'Your request was saved. Check the attachments and send it when ready. ' + e.message,
          },
        });
      else setError(e.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="form-sheet">
      <Link className="back-link" to={business ? '/orders' : '/studios/' + maker._id}>
        <Icon name="back" size={15} />
        {business ? 'Work queue' : studioName(maker)}
      </Link>
      <h1>{business ? 'Start a customer request' : 'Request a custom piece'}</h1>
      <Notice error>{error}</Notice>
      <BriefForm
        maker={maker}
        business={business}
        customers={customers}
        onSave={save}
        busy={busy}
        onCancel={() => navigate(business ? '/orders' : '/studios/' + maker._id)}
      />
    </div>
  );
}
function RequestData({ business, id }) {
  const { data, error, refresh } = useData(business ? '/studio/customers' : '/studios/' + id);
  return data ? (
    <RequestForm maker={business ? null : data} business={business} customers={business ? data : []} />
  ) : (
    <LoadState error={error} retry={refresh} />
  );
}
export function NewOrder() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const id = params.get('studio');
  const business = user.role === 'business';
  return !business && !id ? (
    <Navigate to="/" replace />
  ) : (
    <RequestData key={id || 'maker'} business={business} id={id} />
  );
}
