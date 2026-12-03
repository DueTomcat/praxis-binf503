import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { LoadState, Notice, useData } from './ui';
import { Logo, studioImage, studioName } from './Identity';

function Editor({ maker, refresh }) {
  const s = maker.studio || {};
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [caption, setCaption] = useState('');
  async function save(path, options, message) {
    if (busy) return false;
    setBusy(true);
    setNotice(null);
    try {
      await api(path, options);
      await refresh();
      setNotice({ message });
      return true;
    } catch (e) {
      setNotice({ error: true, message: e.message });
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function upload(event, kind) {
    const input = event.currentTarget,
      file = input.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setNotice({ error: true, message: 'Choose an image no larger than 3 MB.' });
      input.value = '';
      return;
    }
    const ok = await save(
      '/studio/images/' + kind,
      {
        method: 'POST',
        body: file,
        headers: {
          'Content-Type': file.type,
          'X-File-Name': encodeURIComponent(file.name),
          'X-Caption': encodeURIComponent(caption),
        },
      },
      'Studio photo saved.'
    );
    input.value = '';
    if (ok && kind === 'gallery') setCaption('');
  }
  function remove(kind, id) {
    if (window.confirm('Remove this photo from your public studio?'))
      save('/studio/images/' + kind + '/' + id, { method: 'DELETE' }, 'Photo removed.');
  }
  return (
    <div className="profile-editor">
      <div className="page-head">
        <div>
          <span className="craft">Business account</span>
          <h1>Studio profile</h1>
        </div>
        <Link className="subtle" to={'/studios/' + maker._id}>
          View public studio ↗
        </Link>
      </div>
      <Notice error={notice?.error}>{notice?.message}</Notice>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            '/studio',
            { method: 'PATCH', body: Object.fromEntries(new FormData(e.currentTarget)) },
            'Studio details saved.'
          );
        }}
      >
        <section className="edit-section">
          <h2>Studio details</h2>
          <label>
            Studio name
            <input name="businessName" required maxLength="100" defaultValue={studioName(maker)} />
          </label>
          <div className="form-pair">
            <label>
              Category
              <input name="category" maxLength="55" defaultValue={s.category} placeholder="e.g. Furniture" />
            </label>
            <label>
              Location <small>Optional</small>
              <input
                name="location"
                maxLength="100"
                defaultValue={s.location}
                placeholder="e.g. Maadi, Cairo"
              />
            </label>
          </div>
          <label>
            About your studio
            <textarea name="description" maxLength="500" rows="3" defaultValue={s.description} />
          </label>
          <details className="disclosure">
            <summary>Social links</summary>
            {['instagram', 'facebook', 'whatsapp'].map((k) => (
              <label key={k}>
                {k === 'whatsapp' ? 'WhatsApp' : k[0].toUpperCase() + k.slice(1)}
                <input
                  type="url"
                  name={k}
                  defaultValue={s[k]}
                  placeholder={k === 'whatsapp' ? 'https://wa.me/…' : 'https://' + k + '.com/…'}
                />
              </label>
            ))}
          </details>
          <div>
            <button className="primary" disabled={busy}>
              Save studio details
            </button>
          </div>
        </section>
      </form>
      <section className="edit-section">
        <h2>Brand images</h2>
        <div className="brand-uploads">
          {['logo', 'cover'].map((kind) => (
            <div key={kind}>
              {kind === 'logo' ? (
                <Logo maker={maker} large />
              ) : (
                s.cover && (
                  <img className="edit-cover" alt="Studio cover" src={studioImage(maker._id, s.cover)} />
                )
              )}
              <label>
                {kind === 'logo' ? 'Studio logo' : 'Cover image'}
                <input
                  type="file"
                  disabled={busy}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => upload(e, kind)}
                />
              </label>
              {s[kind] && (
                <button className="text-button" disabled={busy} onClick={() => remove(kind, s[kind])}>
                  Remove {kind}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="edit-section">
        <h2>Portfolio</h2>
        <div className="edit-gallery">
          {s.gallery?.map((p) => (
            <figure key={p.image}>
              <img src={studioImage(maker._id, p.image)} alt={p.caption || 'Portfolio photo'} />
              <figcaption>{p.caption}</figcaption>
              <button className="text-button" disabled={busy} onClick={() => remove('gallery', p.image)}>
                Remove photo
              </button>
            </figure>
          ))}
        </div>
        {(s.gallery?.length || 0) < 8 && (
          <>
            <label>
              Photo caption <small>Optional</small>
              <input maxLength="100" value={caption} onChange={(e) => setCaption(e.target.value)} />
            </label>
            <label>
              Add portfolio photo
              <input
                type="file"
                disabled={busy}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => upload(e, 'gallery')}
              />
            </label>
          </>
        )}
        <small>Up to eight photos. JPEG, PNG or WebP, up to 3 MB each.</small>
      </section>
    </div>
  );
}
export default function StudioEditor({ id }) {
  const { data, error, refresh } = useData('/studios/' + id);
  return data ? (
    <Editor key={id} maker={data} refresh={refresh} />
  ) : (
    <LoadState error={error} retry={refresh} />
  );
}
