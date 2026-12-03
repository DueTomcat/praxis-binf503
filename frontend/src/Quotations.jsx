import React, { useState } from 'react';
import { Badge, date, Empty, money, Panel } from './ui';

const blank = () => ({ name: '', price: '', estimatedDays: '' });
function QuoteForm({ quote, ctx, close }) {
  const [rows, setRows] = useState(quote ? quote.options.map((o) => ({ ...o })) : [blank()]);
  function field(index, key, val) {
    setRows(rows.map((r, i) => (i === index ? { ...r, [key]: val } : r)));
  }
  async function save(e) {
    e.preventDefault();
    const options = rows.map((r) => ({
      name: r.name.trim() || 'Custom piece',
      price: Number(r.price),
      estimatedDays: Number(r.estimatedDays),
    }));
    const send = e.nativeEvent.submitter?.value === 'send';
    if (
      await ctx.act(
        '/quotes' + (quote ? '/' + quote._id : ''),
        quote ? 'PATCH' : 'POST',
        { options, send },
        send ? 'Quotation sent to the customer.' : 'Quotation draft saved.'
      )
    )
      close();
  }
  return (
    <form onSubmit={save} className="stack editor">
      <h3>{quote ? 'Edit quotation' : 'New quotation'}</h3>
      {rows.map((r, i) => (
        <fieldset className="quote-fields" key={i}>
          <legend>{rows.length > 1 ? 'Option ' + (i + 1) : 'Price and timing'}</legend>
          {rows.length > 1 && (
            <label>
              Option name
              <input
                required
                maxLength="100"
                value={r.name}
                onChange={(e) => field(i, 'name', e.target.value)}
              />
            </label>
          )}
          <div className="form-pair">
            <label>
              Price (EGP)
              <input
                type="number"
                min="0"
                max="100000000"
                step=".01"
                required
                value={r.price}
                onChange={(e) => field(i, 'price', e.target.value)}
              />
            </label>
            <label>
              Lead time (days)
              <input
                type="number"
                min="1"
                max="3650"
                required
                value={r.estimatedDays}
                onChange={(e) => field(i, 'estimatedDays', e.target.value)}
              />
            </label>
          </div>
          {rows.length > 1 && (
            <button
              type="button"
              className="text-button"
              onClick={() => setRows(rows.filter((_, n) => n !== i))}
            >
              Remove option {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      {rows.length < 8 && (
        <button type="button" className="text-button" onClick={() => setRows([...rows, blank()])}>
          + Add option
        </button>
      )}
      <div className="actions">
        <button className="primary" value="send" disabled={ctx.busy}>
          Send quotation
        </button>
        <button value="draft" disabled={ctx.busy}>
          Save quotation draft
        </button>
        {quote && (
          <button type="button" onClick={close}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
function Decision({ quote, ctx }) {
  const [selected, setSelected] = useState(quote.options.length === 1 ? 0 : null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        ctx.act(
          '/quotes/' + quote._id + '/decision',
          'POST',
          { decision: 'accept', selectedOption: selected },
          'Quotation option accepted.'
        );
      }}
    >
      <fieldset>
        <legend>{quote.options.length > 1 ? 'Choose an option' : 'Your quotation'}</legend>
        {quote.options.map((o, i) => (
          <label key={i} className={'option' + (selected === i ? ' chosen' : '')}>
            {quote.options.length > 1 && (
              <input
                type="radio"
                name="quoteOption"
                checked={selected === i}
                onChange={() => setSelected(i)}
                required
              />
            )}
            <span>
              <strong>{o.name}</strong>
              <small>{o.estimatedDays} days</small>
            </span>
            <b>{money(o.price)}</b>
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button className="primary" disabled={ctx.busy || selected === null}>
          {quote.options.length === 1 ? 'Accept quotation' : 'Accept option'}
        </button>
        <button
          type="button"
          disabled={ctx.busy}
          onClick={() =>
            ctx.act(
              '/quotes/' + quote._id + '/decision',
              'POST',
              { decision: 'reject' },
              'Quotation declined.'
            )
          }
        >
          Decline quotation
        </button>
      </div>
    </form>
  );
}
export default function Quotations({ ctx }) {
  const { order, quotes, business, busy, act } = ctx;
  const [edit, setEdit] = useState(null);
  const open = !order.pendingChange && !['draft', 'in_progress', 'completed'].includes(order.status);
  const canCreate =
    business &&
    open &&
    !order.acceptedQuote &&
    !quotes.some((q) => q.revision === order.revision && ['draft', 'sent'].includes(q.status));
  const current = quotes.find((item) => item.revision === order.revision);
  return (
    <Panel title="Quotations">
      {canCreate && <QuoteForm ctx={ctx} close={() => setEdit(null)} />}
      {!quotes.length && !canCreate && (
        <Empty title="No quotation yet">
          {business
            ? 'Prepare prices and lead times for the submitted brief.'
            : 'Prices and lead times will appear here when the business sends a quotation.'}
        </Empty>
      )}
      {quotes.map((q) => {
        const history = q._id !== current?._id || q.revision !== order.revision;
        const card = (
          <article className="record" key={q._id}>
            <div className="record-head">
              <div>
                {q.revision !== order.revision && <span className="eyebrow">Earlier specifications</span>}
                <h3>{q.status === 'draft' ? 'Draft quotation' : 'Quotation'}</h3>
              </div>
              <Badge value={q.status} />
            </div>
            {edit === q._id && q.status === 'draft' && open ? (
              <QuoteForm quote={q} ctx={ctx} close={() => setEdit(null)} />
            ) : !business && open && q.revision === order.revision && q.status === 'sent' ? (
              <Decision quote={q} ctx={ctx} />
            ) : (
              <div>
                {q.options.map((o, i) => (
                  <div className={'option static' + (q.selectedOption === i ? ' chosen' : '')} key={i}>
                    <span>
                      <strong>{o.name}</strong>
                      <small>
                        {o.estimatedDays} days{q.selectedOption === i ? ' · Selected option' : ''}
                      </small>
                    </span>
                    <b>{money(o.price)}</b>
                  </div>
                ))}
              </div>
            )}
            {q.decidedAt && <small className="muted">Decision recorded {date(q.decidedAt)}</small>}
            {business && open && q.status === 'draft' && q.revision === order.revision && edit !== q._id && (
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    act('/quotes/' + q._id + '/send', 'POST', null, 'Quotation sent to the customer.')
                  }
                >
                  Send quotation
                </button>
                <button onClick={() => setEdit(q._id)}>Edit draft</button>
                <button
                  className="text-button destructive"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Delete this quotation draft?'))
                      act('/quotes/' + q._id, 'DELETE', null, 'Quotation draft deleted.');
                  }}
                >
                  Delete quotation
                </button>
              </div>
            )}
          </article>
        );
        return history ? (
          <details className="disclosure" key={q._id}>
            <summary>Earlier quotation · {date(q.createdAt)}</summary>
            {card}
          </details>
        ) : (
          card
        );
      })}
    </Panel>
  );
}
