import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

/** What a module's web/index.tsx exports. */
export interface ModuleWeb {
  id: string;
  routes: { path: string; element: ReactNode }[];
  nav: { label: string; to: string }[];
  /** Components a module adds to named slots on core pages. If the module is off, they never render. */
  slots: Record<string, (props: Record<string, unknown>) => ReactNode>;
}

// Every module on disk is bundled, but only ones the server reports as enabled are used.
// Delete a module's folder and it simply drops out of this list.
const found = import.meta.glob(['../../../modules/*/web/index.tsx', '!../../../modules/_*/web/index.tsx'], {
  eager: true,
}) as Record<string, { default: ModuleWeb }>;
const onDisk: ModuleWeb[] = Object.values(found).map((m) => m.default);

const Ctx = createContext<ModuleWeb[]>([]);

export function ModuleProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ModuleWeb[]>([]);

  useEffect(() => {
    api<{ modules: { id: string }[] }>('/api/modules')
      .then(({ modules }) => {
        const ids = new Set(modules.map((m) => m.id));
        setActive(onDisk.filter((m) => ids.has(m.id)));
      })
      .catch(() => setActive([]));
  }, []);

  return <Ctx.Provider value={active}>{children}</Ctx.Provider>;
}

export const useModules = () => useContext(Ctx);

/** A named place on a core page where modules can add things. Renders nothing if none do. */
export function Slot({ name, ...props }: { name: string } & Record<string, unknown>) {
  const modules = useModules();
  return (
    <>
      {modules.map((m) => {
        const render = m.slots[name];
        return render ? <div key={m.id}>{render(props)}</div> : null;
      })}
    </>
  );
}
