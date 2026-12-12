import { useSyncExternalStore } from 'react';

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
const listeners = new Set();
let stopWatching;
let themeObserver;

function normalizePreference(value) {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function getStoredPreference() {
  try {
    return normalizePreference(window.localStorage.getItem('theme'));
  } catch {
    return normalizePreference(root.dataset.themePreference);
  }
}

function resolveAppearance(preference) {
  if (preference !== 'system') return preference;
  return systemTheme.matches ? 'dark' : 'light';
}

const initialPreference = getStoredPreference();
let current = { preference: initialPreference, appearance: resolveAppearance(initialPreference) };

function syncTheme(preference) {
  const appearance = resolveAppearance(preference);
  if (root.dataset.themePreference !== preference) root.dataset.themePreference = preference;
  if (root.dataset.theme !== appearance) root.dataset.theme = appearance;
  root.classList.toggle('dark', appearance === 'dark');
  root.style.colorScheme = appearance;
  themeObserver?.takeRecords();

  if (current.preference === preference && current.appearance === appearance) return;
  current = { preference, appearance };
  listeners.forEach(listener => listener());
}

function watchTheme() {
  themeObserver = new MutationObserver(() => syncTheme(getStoredPreference()));
  // The native container writes the existing storage key and data-theme attribute.
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  const syncStorage = (event) => {
    if (event.key === 'theme' || event.key === null) syncTheme(getStoredPreference());
  };
  const syncSystem = () => {
    if (current.preference === 'system') syncTheme('system');
  };
  window.addEventListener('storage', syncStorage);
  systemTheme.addEventListener('change', syncSystem);
  syncTheme(getStoredPreference());
  return () => {
    themeObserver.disconnect();
    themeObserver = undefined;
    window.removeEventListener('storage', syncStorage);
    systemTheme.removeEventListener('change', syncSystem);
  };
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) stopWatching = watchTheme();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopWatching();
  };
}

function getSnapshot() {
  return current;
}

function choosePreference(value) {
  const preference = normalizePreference(value);
  try {
    window.localStorage.setItem('theme', preference);
  } catch {
    // The chosen preference remains active for this page.
  }
  syncTheme(preference);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot);
  return { ...theme, choosePreference };
}
