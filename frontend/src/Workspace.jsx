import React, { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { BriefForm } from './Orders';
import { FileForm, LoadState, Notice, Panel, PrivateImage, SpecList, useData } from './ui';
import { Icon, MakerLink, ProgressTrack } from './Identity';
import { orderStage } from './stage';
import Quotations from './Quotations';
import Designs from './Designs';
import { Changes, Production } from './Progress';

const tabs = {
  brief: 'Brief',
  quotations: 'Quotations',
  designs: 'Designs',
  production: 'Production',
  changes: 'Changes',
};
function Brief({ ctx }) {
  const { order, business, act, upload, busy, base } = ctx;
  const [editing, setEditing] = useState(false);
  const draft = !business && order.status === 'draft';
  return (
    <>
      <Panel
        title="Order brief"
        action={draft && !editing && <button onClick={() => setEditing(true)}>Edit brief</button>}
      >
        {editing && draft ? (
          <BriefForm
            order={order}
            busy={busy}
            onCancel={() => setEditing(false)}
            onSave={async (data) => {
              if (await act('', 'PATCH', data, 'Brief saved.')) setEditing(false);
            }}
          />
        ) : (
          <>
            <dl className="brief-meta">
              <div>
                <dt>Quantity</dt>
                <dd>{order.quantity}</dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd>{order.customer.name}</dd>
              </div>
              <div>
                <dt>Business</dt>
                <dd>{order.business.businessName || order.business.name}</dd>
              </div>
            </dl>
            {order.description && <p className="prewrap">{order.description}</p>}
            {!!order.specifications.length && (
              <>
                <h3>Specifications</h3>
                <SpecList rows={order.specifications} />
              </>
            )}
          </>
        )}
      </Panel>
      <Panel title="Reference images">
        {order.referenceFiles.length ? (
          <div className="references">
            {order.referenceFiles.map((f) => (
              <figure key={f._id}>
                <PrivateImage path={base + '/files/' + f._id} alt={f.filename} />
                <figcaption>
                  {f.filename}
                  {draft && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => act('/references/' + f._id, 'DELETE', null, 'Reference removed.')}
                    >
                      Remove
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="muted">No reference images attached.</p>
        )}
        {draft && order.referenceFiles.length < 5 && (
          <FileForm
            label="Reference image"
            busy={busy}
            onUpload={(file) => upload('/references', file, 'Reference added.')}
          />
        )}
      </Panel>
      {draft && !editing && (
        <div className="actions split">
          <button
            className="primary"
            disabled={busy}
            onClick={() => act('/submit', 'POST', null, 'Order submitted to the business.')}
          >
            {order.startedByBusiness ? 'Confirm request' : 'Submit order'}
          </button>
          <button
            disabled={busy}
            className="text-button destructive"
            onClick={() => {
              if (window.confirm('Delete this draft and its reference images?')) ctx.remove();
            }}
          >
            Delete draft
          </button>
        </div>
      )}
    </>
  );
}

export default function Workspace({ id }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const base = '/orders/' + id;
  const { data, error, refresh } = useData(base);
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [notice, setNotice] = useState(location.state?.notice ? { message: location.state.notice } : null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const changeTab = (tab) => {
    setParams(tab ? { tab } : {});
    setNotice(null);
  };
  async function act(suffix, method, body, message, headers = {}) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await api(base + suffix, { method, body, headers: { 'If-Match': String(data.order.__v), ...headers } });
      if (method === 'DELETE' && !suffix) {
        navigate('/orders', { replace: true });
        return true;
      }
      await refresh();
      setNotice({ message });
      return true;
    } catch (e) {
      setNotice({ error: true, message: e.message });
      if (e.status === 409) await refresh();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!data)
    return (
      <>
        <div className="crumb">
          <Link to="/orders">Orders</Link>
        </div>
        <LoadState error={error} retry={refresh} />
      </>
    );
  const { order, quotes, designs, changes } = data;
  const business = user.role === 'business';
  const currentDesign = designs.find((d) => d.revision === order.revision);
  const stage = orderStage({ ...order, designState: currentDesign?.status }, business);
  const chosen = params.get('tab');
  const active = Object.hasOwn(tabs, chosen) ? chosen : stage.section;
  const waiting =
    !chosen &&
    !business &&
    !order.pendingChange &&
    (order.status === 'submitted' || (order.status === 'design_review' && !currentDesign));
  const image = currentDesign?.image || order.referenceFiles[0]?._id;
  const ctx = {
    order,
    quotes,
    designs,
    changes,
    business,
    act,
    busy,
    base,
    upload: (url, file, msg) =>
      act(url, 'POST', file, msg, {
        'Content-Type': file.type,
        'X-File-Name': encodeURIComponent(file.name),
      }),
    remove: () => act('', 'DELETE'),
  };
  const panels = {
    brief: Brief,
    quotations: Quotations,
    designs: Designs,
    production: Production,
    changes: Changes,
  };
  const Active = panels[active];
  return (
    <article className="order-detail">
      <Link className="back-link" to="/orders">
        <Icon name="back" size={15} />
        {business ? 'Work queue' : 'My orders'}
      </Link>
      <div className="detail-heading">
        <div>
          {business ? (
            <span className="craft">Request from {order.customer.name}</span>
          ) : (
            <MakerLink maker={order.business} />
          )}
          <h1>{order.title}</h1>
          <p className={'order-message' + (stage.attention ? ' attention' : '')}>
            <i aria-hidden="true" />
            {stage.title}
          </p>
        </div>
        {image && (active !== 'designs' || waiting) && (
          <div className="detail-thumb">
            <PrivateImage path={base + '/files/' + image} alt={order.title} />
          </div>
        )}
      </div>
      <ProgressTrack stage={stage} />
      <Notice error>{error}</Notice>
      <Notice error={notice?.error}>{notice?.message}</Notice>
      {chosen && (
        <button className="text-button return-step" onClick={() => changeTab(null)}>
          Back to current step
        </button>
      )}
      {waiting ? (
        <div className="waiting-note">
          <Icon name="check" />
          <p>
            {order.status === 'submitted'
              ? 'Your request is with the studio. The price and lead time will appear here.'
              : 'Your maker will share a design here for you to review.'}
          </p>
        </div>
      ) : (
        <div className="focus-panel">
          <Active key={active} ctx={ctx} />
        </div>
      )}
      <details className="disclosure order-history">
        <summary>Order details and history</summary>
        <nav aria-label="Order sections">
          {Object.entries(tabs).map(([key, label]) => (
            <button
              key={key}
              aria-label={label}
              aria-current={chosen === key ? 'page' : undefined}
              onClick={(e) => {
                changeTab(key);
                e.currentTarget.closest('article.order-detail')?.scrollIntoView({ block: 'start' });
              }}
            >
              {label}
              <Icon name="arrow" size={15} />
            </button>
          ))}
        </nav>
      </details>
      {!business &&
        order.acceptedQuote &&
        !order.pendingChange &&
        !order.startedAt &&
        active !== 'changes' && (
          <button className="text-button" onClick={() => changeTab('changes')}>
            Change my specifications
          </button>
        )}
    </article>
  );
}
