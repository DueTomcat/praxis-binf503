import React, { useState } from 'react';
import { Badge, date, Empty, FileForm, Panel, PrivateImage } from './ui';

function DesignVersion({ design, ctx, latest }) {
  const { order, business, busy, act, base } = ctx;
  const [pin, setPin] = useState(null);
  const [pinText, setPinText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [writingNote, setWritingNote] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(latest);
  const editable =
    !business &&
    latest &&
    !order.pendingChange &&
    design.revision === order.revision &&
    design.status === 'pending';
  const url = '/designs/' + design._id;
  async function sendPin(event) {
    event.preventDefault();
    const revise = event.nativeEvent.submitter?.value === 'revise';
    const point = { ...pin, text: pinText };
    const saved = revise
      ? await act(
          url + '/decision',
          'POST',
          { decision: 'revise', pin: point, feedback },
          'Design revision requested.'
        )
      : await act(url + '/pins', 'POST', point, 'Feedback pinned.');
    if (saved) {
      setPin(null);
      setPinText('');
    }
  }
  function choose(e) {
    if (!editable || !loaded) return;
    const box = e.currentTarget.getBoundingClientRect();
    const point =
      e.detail === 0
        ? { x: 0.5, y: 0.5 }
        : { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
    setPin({ x: Math.max(0, Math.min(1, point.x)), y: Math.max(0, Math.min(1, point.y)) });
  }
  function nudge(e) {
    if (!editable || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const current = pin || { x: 0.5, y: 0.5 };
    setPin({
      x: Math.max(
        0,
        Math.min(1, current.x + (e.key === 'ArrowRight' ? 0.02 : e.key === 'ArrowLeft' ? -0.02 : 0))
      ),
      y: Math.max(
        0,
        Math.min(1, current.y + (e.key === 'ArrowDown' ? 0.02 : e.key === 'ArrowUp' ? -0.02 : 0))
      ),
    });
  }
  const picture = (
    <>
      <PrivateImage
        path={base + '/files/' + design.image}
        alt={'Design preview version ' + design.version}
        onLoad={() => setLoaded(true)}
      />
      {design.comments.map((c, i) => (
        <span key={c._id} className="pin" style={{ left: c.x * 100 + '%', top: c.y * 100 + '%' }}>
          {i + 1}
        </span>
      ))}
      {editable && pin && (
        <span className="pin new-pin" style={{ left: pin.x * 100 + '%', top: pin.y * 100 + '%' }}>
          +
        </span>
      )}
    </>
  );
  return (
    <article className="record">
      {!editable && (
        <div className="record-head">
          <div>
            {design.revision !== order.revision && <span className="eyebrow">Earlier specifications</span>}
            <h3>Design version {design.version}</h3>
          </div>
          <Badge value={design.status} />
        </div>
      )}
      {!latest && (
        <button className="text-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Hide version' : 'View version and feedback'}
        </button>
      )}
      {(latest || expanded) && (
        <>
          <div className="image-stage">
            {editable ? (
              <button
                className="pin-canvas"
                aria-label="Place a feedback pin"
                aria-describedby={'pin-help-' + design._id}
                onClick={choose}
                onKeyDown={nudge}
              >
                {picture}
              </button>
            ) : (
              <div className="pin-canvas">{picture}</div>
            )}
          </div>
          {editable && (
            <p id={'pin-help-' + design._id} className="muted small">
              Select a spot on the preview to pin feedback.
              <span className="sr-only"> Press Enter and use the arrow keys to position the pin.</span>
            </p>
          )}
          {!!design.comments.length && (
            <ol className="feedback">
              {design.comments.map((c, i) => (
                <li key={c._id}>
                  <b>{i + 1}</b>
                  <span>{c.text}</span>
                </li>
              ))}
            </ol>
          )}
          {editable && pin && (
            <form className="stack editor" onSubmit={sendPin}>
              <label>
                Pin feedback
                <input
                  value={pinText}
                  maxLength="600"
                  required
                  onChange={(e) => setPinText(e.target.value)}
                />
              </label>
              <div className="actions">
                <button className="primary" value="revise" disabled={busy}>
                  Send revision request
                </button>
                <button value="pin" disabled={busy}>
                  Save pin
                </button>
                <button type="button" className="text-button" onClick={() => setPin(null)}>
                  Cancel pin
                </button>
              </div>
            </form>
          )}
          {design.feedback && <blockquote>{design.feedback}</blockquote>}
          {design.decidedAt && <small className="muted">Decision recorded {date(design.decidedAt)}</small>}
          {editable && !pin && (
            <div className="stack">
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy || !loaded}
                  onClick={() =>
                    act(url + '/decision', 'POST', { decision: 'approve' }, 'Design approved for this brief.')
                  }
                >
                  Approve design
                </button>
                {!writingNote && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (design.comments.length)
                        act(url + '/decision', 'POST', { decision: 'revise' }, 'Design revision requested.');
                      else setWritingNote(true);
                    }}
                  >
                    Request revision
                  </button>
                )}
              </div>
              {writingNote && (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act(
                      url + '/decision',
                      'POST',
                      { decision: 'revise', feedback },
                      'Design revision requested.'
                    );
                  }}
                >
                  <label>
                    What should change?
                    <textarea
                      required
                      autoFocus
                      rows="2"
                      maxLength="1000"
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                    />
                  </label>
                  <div className="actions">
                    <button disabled={busy || !feedback.trim()}>Send revision request</button>
                    <button type="button" className="text-button" onClick={() => setWritingNote(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}
export default function Designs({ ctx }) {
  const { order, business, designs, upload, busy } = ctx;
  const latest = designs[0];
  const canUpload =
    business &&
    order.acceptedQuote &&
    !order.pendingChange &&
    !order.approvedDesign &&
    order.status === 'design_review' &&
    (!latest || latest.revision !== order.revision || latest.status === 'changes_requested');
  return (
    <Panel title="Design review">
      {canUpload && (
        <FileForm
          label="New design preview"
          busy={busy}
          onUpload={(file) => upload('/designs', file, 'Design version shared with the customer.')}
        />
      )}
      {!designs.length && (
        <Empty title="No design versions yet">
          {order.acceptedQuote
            ? 'The next design preview will appear here.'
            : 'Design review opens after a quotation is accepted.'}
        </Empty>
      )}
      {latest?.revision === order.revision && (
        <DesignVersion key={latest._id} design={latest} ctx={ctx} latest />
      )}
      {designs.some((d) => d._id !== latest?._id || d.revision !== order.revision) && (
        <details className="disclosure">
          <summary>Previous designs and feedback</summary>
          {designs
            .filter((d) => d._id !== latest?._id || d.revision !== order.revision)
            .map((d) => (
              <DesignVersion key={d._id} design={d} ctx={ctx} latest={false} />
            ))}
        </details>
      )}
    </Panel>
  );
}
