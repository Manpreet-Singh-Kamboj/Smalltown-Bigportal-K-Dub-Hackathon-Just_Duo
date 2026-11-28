// Modules may import ONLY from '@web-platform'.
import type { ModuleWeb } from '@web-platform';

function Page() {
  return (
    <main>
      <h1>Elder Connections</h1>
      <p>This module is running.</p>
    </main>
  );
}

const mod: ModuleWeb = {
  id: 'elder-connections',
  routes: [{ path: '/elder-connections', element: <Page /> }],
  nav: [{ label: 'Elder Connections', to: '/elder-connections' }],
  // Add components to core pages through named slots, e.g.:
  // slots: { 'business-page-sidebar': (props) => <div>...</div> },
  slots: {},
};

export default mod;
