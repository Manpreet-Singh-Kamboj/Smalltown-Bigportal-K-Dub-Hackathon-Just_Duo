import { useState } from 'react';

const SAMPLE_PROMPTS = [
  { title: 'Plan a Saturday', prompt: 'Using the Fergie town portal, what is on this weekend? Pick two free things and tell me when and where each one starts.' },
  { title: 'Find somewhere open', prompt: 'Which bakeries or cafes in Fergie are open right now? Give me the street and the phone number.' },
  { title: 'Check before you go', prompt: 'Look up Bannock Bakehouse on the Fergie portal. What are their hours on Sunday, and do they have any deals this week?' },
  { title: 'Help me write a notice', prompt: 'I want to ask neighbours on the Fergie community board for a ladder to borrow. Look at a few recent posts, then help me write a short, friendly one.' },
];

const LOOKUPS = [
  { id: 'search_businesses', label: 'Find a business', input: 'What are you looking for?', placeholder: 'bakery', args: (v: string) => ({ query: v, limit: 5 }) },
  { id: 'get_business', label: 'One business in detail', input: 'Business id (from a search)', placeholder: 'bannock-bakehouse', args: (v: string) => ({ id: v.trim() }) },
  { id: 'whats_on', label: "What's on", input: null, placeholder: '', args: () => ({ limit: 5 }) },
  { id: 'community_board', label: 'Community board', input: null, placeholder: '', args: () => ({ limit: 5 }) },
  { id: 'list_categories', label: 'Kinds of business', input: null, placeholder: '', args: () => ({}) },
] as const;

function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="quiet" onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); }}>
      {done ? 'Copied' : label}
    </button>
  );
}

/** Calls the real /mcp address, exactly as an AI tool would. */
async function callTool(name: string, args: Record<string, unknown>) {
  const res = await fetch('/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const raw = await res.text();
  if (!raw) throw new Error('The server gave no answer. Is it running, and is /mcp reachable at this address?');
  const body = JSON.parse(raw) as { result?: { content: { text: string }[] }; error?: { message: string } };
  if (!res.ok || body.error || !body.result) throw new Error(body.error?.message ?? 'The lookup did not answer.');
  return body.result.content[0]?.text ?? '';
}

function TryIt() {
  const [pick, setPick] = useState<(typeof LOOKUPS)[number]>(LOOKUPS[0]);
  const [value, setValue] = useState('bakery');
  const [out, setOut] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { setOut(await callTool(pick.id, pick.args(value))); } catch (x) { setOut(null); setErr((x as Error).message); }
    setBusy(false);
  }

  return (
    <section className="ai-try-it" aria-labelledby="ai-live">
      <h2 id="ai-live">Try it right here</h2>
      <p>This runs the same lookups your assistant would, against the live town information. Nothing is saved.</p>
      <div role="tablist" aria-label="Choose a lookup" className="ai-tabs">
        {LOOKUPS.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={pick.id === l.id} className={pick.id === l.id ? 'on' : ''}
            onClick={() => { setPick(l); setValue(l.placeholder); setOut(null); setErr(null); }}>{l.label}</button>
        ))}
      </div>
      <form onSubmit={run} className="ai-run">
        {pick.input && (
          <label>{pick.input}
            <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={100} required />
          </label>
        )}
        <button type="submit" disabled={busy}>{busy ? 'Asking...' : 'Run this lookup'}</button>
      </form>
      <div aria-live="polite">
        {err && <p className="error" role="alert">{err}</p>}
        {out !== null && (
          <div className="ai-result">
            <p className="ai-result-head">What your assistant receives <Copy text={out} label="Copy reply" /></p>
            <pre><code>{out}</code></pre>
          </div>
        )}
      </div>
    </section>
  );
}

/** What this is, how to test it here, and how to connect a real assistant. */
export function AiHelp() {
  const url = `${window.location.origin}/mcp`;
  const cursorConfig = JSON.stringify({ mcpServers: { fergie: { url } } }, null, 2);
  const desktopConfig = JSON.stringify({ mcpServers: { fergie: { command: 'npx', args: ['-y', 'mcp-remote', url] } } }, null, 2);

  return (
    <main className="ai-page">
      <header className="ai-hero">
        <div>
          <p className="hero-kicker">For anyone who uses an AI assistant</p>
          <h1>Ask your AI about Fergie</h1>
          <p className="lead">
            Assistants often get small-town details wrong. Connect yours to Fergie's own information and it can look up
            real hours, events and notices, instead of guessing.
          </p>
        </div>
        <figure className="ai-chat" aria-label="Example conversation">
          <p className="ai-q">Which bakeries in Fergie are open on Sunday morning?</p>
          <p className="ai-a">
            I looked at the Fergie directory. Here are the places open on Sunday morning, with their street and phone number.
            Their pages say when they were last updated.
          </p>
          <figcaption>An example. Your assistant's words will differ.</figcaption>
        </figure>
      </header>

      <TryIt />

      <section aria-labelledby="ai-connect">
        <h2 id="ai-connect">Connect your own assistant</h2>
        <ol className="ai-steps">
          <li>
            <h3>Copy the address</h3>
            <p>It is a read-only door. It can only show what any visitor can already see, and it cannot post or change anything.</p>
            <p><code className="ai-url">{url}</code> <Copy text={url} /></p>
          </li>
          <li>
            <h3>Add it to your tool</h3>
            <p>Look for &ldquo;MCP servers&rdquo; in your assistant's settings.</p>
            <details>
              <summary>Cursor, VS Code and tools that take a web address</summary>
              <pre><code>{cursorConfig}</code></pre>
              <Copy text={cursorConfig} />
            </details>
            <details>
              <summary>Claude Desktop and tools that need a small helper</summary>
              <p>Needs Node.js installed.</p>
              <pre><code>{desktopConfig}</code></pre>
              <Copy text={desktopConfig} />
            </details>
          </li>
          <li>
            <h3>Ask a question</h3>
            <p>Try one of these. Copy it and paste it in.</p>
          </li>
        </ol>
        <ul className="plain ai-prompts">
          {SAMPLE_PROMPTS.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>&ldquo;{p.prompt}&rdquo;</p>
              <Copy text={p.prompt} />
            </li>
          ))}
        </ul>
        <p>
          No MCP in your tool? Assistants that browse the web can read <a href="/llms.txt">our plain-text guide</a> and any
          business page directly, because the details are written into the page for machines.
        </p>
      </section>

      <section aria-labelledby="ai-safe">
        <h2 id="ai-safe">Checking what an AI tells you</h2>
        <ul>
          <li><strong>Ask where the answer came from.</strong> A good answer names the page it used. Open it and read it yourself.</li>
          <li><strong>Phone before a long trip.</strong> Hours change. Every page shows when it was last updated.</li>
          <li><strong>Keep your own details out.</strong> Never type your address, bank details or passwords into an AI tool. You do not need to here.</li>
          <li><strong>Confident is not the same as correct.</strong> If it sounds too sure, check.</li>
        </ul>
      </section>
    </main>
  );
}
