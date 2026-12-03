import React, { useState } from 'react';
import { Badge, date, Empty, Panel, SpecFields } from './ui';

function Step({ step, ctx, planning }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(step.name);
  const [pendingCompletion, setPendingCompletion] = useState(null);
  const checked = pendingCompletion ?? step.completed;
  const { order, business, busy, act } = ctx;
  const url = '/production/steps/' + step._id;
  async function toggle(event) {
    const completed = event.target.checked;
    setPendingCompletion(completed);
    try {
      await act(url, 'PATCH', { completed }, 'Progress updated.');
    } finally {
      setPendingCompletion(null);
    }
  }
  return (
    <li className={'step' + (checked ? ' checked' : '')}>
      <span className="step-index">{String(step.order).padStart(2, '0')}</span>
      {editing && planning ? (
        <form
          className="inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act(url, 'PATCH', { name }, 'Step renamed.')) setEditing(false);
          }}
        >
          <label className="grow">
            Step name
            <input value={name} required maxLength="100" onChange={(e) => setName(e.target.value)} />
          </label>
          <button disabled={busy}>Save</button>
          <button type="button" className="text-button" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <>
          <div className="grow">
            <strong>{step.name}</strong>
            {step.completedAt && <small>Finished {date(step.completedAt)}</small>}
          </div>
          {business && planning && (
            <div className="actions small-actions">
              <button
                className="text-button"
                onClick={() => {
                  setName(step.name);
                  setEditing(true);
                }}
              >
                Rename
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => act(url, 'DELETE', null, 'Step removed.')}
              >
                Remove
              </button>
            </div>
          )}
          {business && order.status === 'in_progress' ? (
            <label className="check">
              <input
                type="checkbox"
                checked={checked}
                disabled={busy}
                aria-label={'Complete ' + step.name}
                onChange={toggle}
              />
              {checked ? 'Done' : 'Mark done'}
            </label>
          ) : (
            !planning && <small>{step.completed ? 'Done' : 'Pending'}</small>
          )}
        </>
      )}
    </li>
  );
}
export function Production({ ctx }) {
  const { order, business, busy, act } = ctx;
  const [name, setName] = useState('');
  const steps = order.productionSteps;
  const done = steps.filter((s) => s.completed).length;
  const planning =
    business && !order.pendingChange && !['draft', 'in_progress', 'completed'].includes(order.status);
  return (
    <Panel title="Production">
      <div className="approval-strip">
        <span>
          Quotation <b>{order.acceptedQuote ? 'Accepted' : 'Pending'}</b>
        </span>
        <span>
          Design <b>{order.approvedDesign ? 'Approved' : 'Pending'}</b>
        </span>
      </div>
      {!!steps.length && (
        <>
          <div className="progress-line">
            <span>
              {done} of {steps.length} steps finished
            </span>
            <progress value={done} max={steps.length} />
          </div>
          <ol className="steps">
            {steps.map((step) => (
              <Step key={step._id} step={step} ctx={ctx} planning={planning} />
            ))}
          </ol>
        </>
      )}
      {!steps.length && (
        <Empty title="Making steps">
          {business
            ? 'Start with “Make the piece” and “Finishing check”, or add your own steps.'
            : 'The business will add the steps for your order here.'}
        </Empty>
      )}
      {planning && (
        <details className="disclosure">
          <summary>Customize making steps</summary>
          <form
            className="inline-form add-step"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act('/production/steps', 'POST', { name }, 'Production step added.')) setName('');
            }}
          >
            <label className="grow">
              New step
              <input
                placeholder="e.g. Cut and assemble"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength="100"
                required
              />
            </label>
            <button disabled={busy}>Add step</button>
          </form>
        </details>
      )}
      {planning && (
        <div className="stack">
          <p className="muted small">
            {order.status !== 'ready' && 'The customer needs to approve the quotation and design first.'}
          </p>
          <div>
            <button
              className="primary"
              disabled={busy || order.status !== 'ready'}
              onClick={() => act('/production/start', 'POST', { useDefaults: true }, 'Production started.')}
            >
              Start production
            </button>
          </div>
        </div>
      )}
      {business && order.status === 'in_progress' && (
        <button
          className="primary"
          disabled={busy || done !== steps.length}
          onClick={() => act('/production/complete', 'POST', null, 'Order marked complete.')}
        >
          Complete order
        </button>
      )}
      {order.completedAt && <p className="completion">✓ Order completed on {date(order.completedAt)}.</p>}
    </Panel>
  );
}
function ChangeDiff({ change }) {
  const previous = change.previousSpecifications.map((r) => r.name + '\u0000' + r.value);
  const proposed = change.proposedSpecifications.map((r) => r.name + '\u0000' + r.value);
  const removed = change.previousSpecifications.filter((_, i) => !proposed.includes(previous[i]));
  const added = change.proposedSpecifications.filter((_, i) => !previous.includes(proposed[i]));
  return (
    <div className="diff">
      {removed.map((r, i) => (
        <p key={'old' + i}>
          <b>Previous</b> {r.name} · {r.value}
        </p>
      ))}
      {added.map((r, i) => (
        <p key={'new' + i}>
          <b>Proposed</b> {r.name} · {r.value}
        </p>
      ))}
      {!removed.length && !added.length && <p>Specification order updated.</p>}
    </div>
  );
}
function ChangeForm({ ctx, close }) {
  const [rows, setRows] = useState(ctx.order.specifications.map((r) => ({ ...r })));
  const [reason, setReason] = useState('');
  return (
    <form
      className="stack editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await ctx.act('/changes', 'POST', { specifications: rows, reason }, 'Change sent for review.'))
          close();
      }}
    >
      <label>
        Reason for change
        <textarea
          rows="2"
          required
          maxLength="1000"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <SpecFields rows={rows} setRows={setRows} />
      <p className="muted small">
        If accepted, the revised brief will need a new quotation and design approval.
      </p>
      <div className="actions">
        <button className="primary" disabled={ctx.busy}>
          Send change request
        </button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
export function Changes({ ctx }) {
  const { order, business, changes, act, busy } = ctx;
  const [editing, setEditing] = useState(false);
  const canRequest = !business && order.acceptedQuote && !order.pendingChange && !order.startedAt;
  return (
    <Panel
      title="Specification changes"
      action={canRequest && !editing && <button onClick={() => setEditing(true)}>Request change</button>}
    >
      {canRequest && editing && <ChangeForm ctx={ctx} close={() => setEditing(false)} />}
      {!changes.length && !editing && (
        <Empty title="No specification changes">
          {order.startedAt
            ? 'The brief is locked for production.'
            : 'After a quotation is accepted, the customer can propose a change before production starts.'}
        </Empty>
      )}
      {changes.map((c) => (
        <article className="record" key={c._id}>
          <div className="record-head">
            <div>
              <span className="eyebrow">Brief revision {c.fromRevision}</span>
              <h3>{c.reason}</h3>
            </div>
            <Badge value={c.status} />
          </div>
          <ChangeDiff change={c} />
          {c.status === 'accepted' && (
            <p className="muted">
              Applied to revision {c.fromRevision + 1}. The preceding approvals remain in the order history.
            </p>
          )}
          {business && order.pendingChange === c._id && (
            <div className="actions">
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  act(
                    '/changes/' + c._id + '/decision',
                    'POST',
                    { decision: 'accept' },
                    'Brief revised. A new quotation and design approval are required.'
                  )
                }
              >
                Accept change
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  act(
                    '/changes/' + c._id + '/decision',
                    'POST',
                    { decision: 'reject' },
                    'Change declined. Existing approvals are still valid.'
                  )
                }
              >
                Decline change
              </button>
            </div>
          )}
          {c.decidedAt && <small className="muted">Decision recorded {date(c.decidedAt)}</small>}
        </article>
      ))}
    </Panel>
  );
}
