import type { ReactNode } from 'react';

/**
 * Shows admin-written text with three simple rules (no HTML, so nothing unsafe can be added):
 *   "## " at the start of a line  -> a heading
 *   "- " at the start of a line   -> a bullet point
 *   an empty line                 -> a new paragraph
 *   **words**                     -> bold
 * Used by the privacy page and by the admin editor's preview.
 */
export const POLICY_HELP = 'Start a line with ## for a heading, or - for a bullet point. Put **two stars** around words to make them bold. Leave an empty line between paragraphs.';

/** Shown until an admin writes the real policy. */
export const DEFAULT_PRIVACY_TEXT = `**To be written.** The full privacy policy for the Fergie portal is not ready yet.

Until it is, this is how the site already works:

- Your email address and profile are private. Other people see only the name you choose.
- Businesses and hosts see numbers for groups of people, never who you are.
- We don't sell your details or show you ads.`;

/** **bold** inside a line. Everything else stays plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export function PolicyText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let para: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (para.length) out.push(<p key={out.length}>{inline(para.join(' '))}</p>);
    if (bullets.length) out.push(<ul key={out.length}>{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>);
    para = [];
    bullets = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) flush();
    else if (line.startsWith('## ')) {
      flush();
      out.push(<h2 key={out.length}>{inline(line.slice(3))}</h2>);
    } else if (line.startsWith('- ')) {
      if (para.length) flush();
      bullets.push(line.slice(2));
    } else {
      if (bullets.length) flush();
      para.push(line);
    }
  }
  flush();
  return <div className="policy-text">{out}</div>;
}
