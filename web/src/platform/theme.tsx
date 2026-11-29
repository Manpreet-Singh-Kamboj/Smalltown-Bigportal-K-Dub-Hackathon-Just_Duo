import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

export interface ThemeField {
  id: string;
  label: string;
  group: string;
  kind: 'color' | 'font' | 'number' | 'choice';
  help?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}
export type Tokens = Record<string, string | number>;
export interface ThemeSelection {
  base: string;
  custom: Tokens;
  overrides: Record<string, string>;
  modules: Record<string, string>;
}
export interface ThemeData {
  selection: ThemeSelection;
  css: string;
  presets: { id: string; label: string; note: string; tokens: Tokens }[];
  fields: ThemeField[];
  fonts: { id: string; label: string; css: string }[];
}

const Ctx = createContext<{ data: ThemeData | null; reload: () => Promise<void> }>({ data: null, reload: async () => {} });

/** Puts CSS into a <style> tag in the page head (making the tag if the server did not). */
export function setStyleTag(id: string, css: string) {
  let el = document.getElementById(id) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = id;
    document.head.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
}

/** Loads the site design. The server already put it in the page; this keeps it fresh after an admin saves. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ThemeData | null>(null);
  const reload = useCallback(async () => {
    try {
      const d = await api<ThemeData>('/api/theme');
      setData(d);
      setStyleTag('site-theme', d.css);
      document.getElementById('theme-preview')?.remove();
    } catch {
      // Keep whatever look the page already has.
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return <Ctx.Provider value={{ data, reload }}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);

/** Wraps a module's page. If the admin gave this module its own theme, it is applied here. Otherwise nothing changes. */
export function ThemeScope({ module, children }: { module: string; children: ReactNode }) {
  const choice = useTheme().data?.selection.modules[module];
  if (!choice) return <>{children}</>;
  return <div className={`theme-scope theme-p-${choice}`}>{children}</div>;
}
