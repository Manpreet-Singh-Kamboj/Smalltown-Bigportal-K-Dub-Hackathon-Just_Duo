// Modules may import ONLY from '@web-platform'.
import type { ModuleWeb } from '@web-platform';

function Page() {
  return (
    <main>
      <h1>Owner with 5 minutes a week</h1>
      <p>This module is running.</p>
    </main>
  );
}

const mod: ModuleWeb = {
  id: 'owner-weekly',
  routes: [{ path: '/owner-weekly', element: <Page /> }],
  nav: [{ label: 'Owner with 5 minutes a week', to: '/owner-weekly' }],
  // Add components to core pages through named slots, e.g.:
  // slots: { 'business-page-sidebar': (props) => <div>...</div> },
  slots: {},
};

export default mod;
