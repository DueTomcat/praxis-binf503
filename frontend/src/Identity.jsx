import React from 'react';
import { Link } from 'react-router-dom';
import { stages } from './stage';

const paths = {
  explore: 'm12 3 8 4v10l-8 4-8-4V7z M4 7l8 4 8-4 M12 11v10',
  orders: 'M6 6h12l1 14H5L6 6z M9 7V6a3 3 0 0 1 6 0v1',
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21a8 8 0 0 1 16 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  external: 'M6 18 18 6M7 6h11v11',
  location: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0zm-5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  bag: 'M4 8h16v12H4z M8 9V7a4 4 0 0 1 8 0v2',
  back: 'M20 12H4m6-6-6 6 6 6',
  photo: 'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.01',
  check: 'm4 12 5 5L20 6',
};
export function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function studioImage(id, image) {
  return '/api/studios/' + id + '/images/' + image;
}
export function studioName(maker) {
  return maker.businessName || maker.name;
}
export function Logo({ maker, large = false }) {
  const title = studioName(maker);
  return (
    <span className={'studio-logo' + (large ? ' large' : '')} aria-hidden="true">
      {maker.studio?.logo ? (
        <img alt="" src={studioImage(maker._id, maker.studio.logo)} />
      ) : (
        title
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
      )}
    </span>
  );
}
export function MakerLink({ maker }) {
  return (
    <Link className="maker-link" to={'/studios/' + maker._id}>
      <Logo maker={maker} />
      {studioName(maker)}
    </Link>
  );
}
export function ImageFallback({ name, maker }) {
  return (
    <div className="image-fallback" aria-label={'No photo for ' + name}>
      {maker ? <Logo maker={maker} large /> : <Icon name="photo" size={30} />}
    </div>
  );
}
export function ProgressTrack({ stage }) {
  return (
    <ol className="stage-track" aria-label="Order progress">
      {stages.map((name, i) => (
        <li
          key={name}
          className={
            i < stage.index || stage.complete
              ? 'past'
              : i === stage.index
                ? stage.upcoming
                  ? 'upcoming'
                  : 'current'
                : ''
          }
          aria-current={i === stage.index ? 'step' : undefined}
        >
          <span className="track-dot" aria-hidden="true">
            {(i < stage.index || stage.complete) && <Icon name="check" size={10} />}
          </span>
          <span>{i === stage.index && stage.upcoming ? 'Making next' : name}</span>
        </li>
      ))}
    </ol>
  );
}
