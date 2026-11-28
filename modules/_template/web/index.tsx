// Modules may import ONLY from '@web-platform'.
import type { ModuleWeb } from '@web-platform';

function Page() {
  return (
    <main>
      <h1>__NAME__</h1>
      <p>This module is running.</p>
    </main>
  );
}

const mod: ModuleWeb = {
  id: '__ID__',
  routes: [{ path: '/__ID__', element: <Page /> }],
  nav: [{ label: '__NAME__', to: '/__ID__' }],
  // Add components to core pages through named slots, e.g.:
  // slots: { 'business-page-sidebar': (props) => <div>...</div> },
  slots: {},
};

export default mod;
