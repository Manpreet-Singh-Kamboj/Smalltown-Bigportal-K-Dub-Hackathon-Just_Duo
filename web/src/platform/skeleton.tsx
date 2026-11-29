import type { ReactNode } from 'react';

/**
 * Grey placeholders that use the SAME markup and classes as the real cards, so each one is the
 * same size and shape as what will replace it and the page doesn't jump when data arrives.
 * A bar is an inline block that is one text line tall, placed inside the real <h2>, <p> and so on,
 * so it picks up the real font size and spacing. Screen readers hear "Loading".
 * Modules import these from "@web-platform".
 */
function Bar({ w = '100%' }: { w?: string }) {
  return <span className="sk sk-bar" style={{ width: w }} />;
}

const times = (n: number) => Array.from({ length: n }, (_, i) => i);

function Busy({ children, as: Tag = 'div' }: { children: ReactNode; as?: 'div' | 'section' }) {
  return (
    <Tag role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading...</span>
      <div aria-hidden="true">{children}</div>
    </Tag>
  );
}

/** Shop cards, same as BusinessCard. `grid` picks the real list class (card-grid or open-grid). */
export function SkeletonCards({ count = 6, kind = 'business', grid = 'card-grid' }: { count?: number; kind?: 'business' | 'group' | 'maker'; grid?: string }) {
  return (
    <Busy>
      <ul className={grid}>
        {times(count).map((i) =>
          kind === 'business' ? (
            <li key={i} className="card business-card">
              <div className="card-banner sk-banner-fill">
                <span className="sk sk-plate" />
              </div>
              <h3><Bar w="70%" /></h3>
              <p className="muted"><Bar w="50%" /></p>
              <div className="card-status"><span className="sk sk-pill" /></div>
              <p><Bar /></p>
              <p><Bar w="75%" /></p>
            </li>
          ) : kind === 'group' ? (
            <li key={i} className="card">
              <h2><Bar w="65%" /></h2>
              <p className="muted"><Bar w="45%" /></p>
              <p><Bar /></p>
              <p><Bar w="85%" /></p>
              <p><Bar w="60%" /></p>
              <p className="muted"><Bar w="50%" /></p>
            </li>
          ) : (
            <li key={i} className="card">
              <span className="sk sk-mark" />
              <h2><Bar w="60%" /></h2>
              <p className="muted"><Bar w="40%" /></p>
              <p><Bar /></p>
              <p><Bar w="80%" /></p>
            </li>
          ),
        )}
      </ul>
    </Busy>
  );
}

/** Community Connections cards, same as ExperienceCard, OfferCard and the host cards. */
export function SkeletonExperiences({ count = 3 }: { count?: number }) {
  return (
    <Busy>
      <ul className="ec-grid">
        {times(count).map((i) => (
          <li key={i}>
            <article className="ec-card">
              <div className="ec-band"><Bar w="35%" /><Bar w="25%" /></div>
              <div className="ec-body">
                <h3><Bar w="75%" /></h3>
                <p className="ec-meta"><Bar w="55%" /></p>
                <p><Bar /></p>
                <p><Bar w="80%" /></p>
                <p className="ec-meta"><Bar w="45%" /></p>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </Busy>
  );
}

/** Board posts, same as the board cards. */
export function SkeletonPosts({ count = 5 }: { count?: number }) {
  return (
    <Busy>
      <ul className="board-list">
        {times(count).map((i) => (
          <li key={i} className="card board-card">
            <p className="board-meta"><Bar w="30%" /></p>
            <h2><Bar w="70%" /></h2>
            <p><Bar /></p>
            <p><Bar w="85%" /></p>
            <p className="muted"><Bar w="45%" /></p>
          </li>
        ))}
      </ul>
    </Busy>
  );
}

/** Event cards, same as the weekend events list. */
export function SkeletonEvents({ count = 4 }: { count?: number }) {
  return (
    <Busy>
      <ul className="wk-list">
        {times(count).map((i) => (
          <li key={i}>
            <article className="wk-card">
              <div className="wk-date"><span className="sk sk-date" /></div>
              <div>
                <h2><Bar w="65%" /></h2>
                <p className="wk-meta"><Bar w="80%" /></p>
                <p><Bar w="30%" /></p>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </Busy>
  );
}

/** A whole page: a heading, an intro and a few paragraphs. */
export function SkeletonPage() {
  return (
    <main>
      <Busy>
        <h1><Bar w="50%" /></h1>
        <p className="lead"><Bar /></p>
        <p><Bar w="92%" /></p>
        <p><Bar w="78%" /></p>
        <p><Bar w="85%" /></p>
      </Busy>
    </main>
  );
}

/** A few lines, for a panel or form. */
export function SkeletonLines({ count = 4 }: { count?: number }) {
  return (
    <Busy>
      {times(count).map((i) => (
        <p key={i}><Bar w={i === count - 1 ? '55%' : '100%'} /></p>
      ))}
    </Busy>
  );
}

/** Home category tiles, same as the real tiles in the category rail. */
export function SkeletonTiles({ count = 6 }: { count?: number }) {
  return (
    <Busy>
      <ul className="rail cats" style={{ overflow: 'hidden' }}>
        {times(count).map((i) => (
          <li key={i}>
            <div className="cat-tile">
              <strong><Bar w="70%" /></strong>
              <span><Bar w="30%" /></span>
            </div>
          </li>
        ))}
      </ul>
    </Busy>
  );
}
