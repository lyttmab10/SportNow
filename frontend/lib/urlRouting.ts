import { ALL_CATEGORIES } from './categoryScope.ts';
import type { AppTab } from '../types.ts';

const VALID_TABS: readonly AppTab[] = [
  'home',
  'live',
  'schedule',
  'standings',
  'awards',
  'manage',
] as const;

export interface AppRouteState {
  tab: AppTab;
  category: string;
  matchId: string | null;
}

export function isValidAppTab(value: string | null): value is AppTab {
  return value !== null && (VALID_TABS as readonly string[]).includes(value);
}

/**
 * Parses URL search parameters (`?tab=...&category=...&match=...`) into app route state.
 * Uses query parameters on `/` so refreshes and shared links work on static hosts without 404s.
 */
export function parseRouteFromSearch(search: string): AppRouteState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawTab = params.get('tab');
  const rawCategory = params.get('category')?.trim();
  const rawMatch = params.get('match')?.trim();

  const tab: AppTab = isValidAppTab(rawTab) ? rawTab : 'home';
  const category = rawCategory && rawCategory.length > 0 ? rawCategory : ALL_CATEGORIES;
  const matchId = rawMatch && /^[a-zA-Z0-9_-]{1,128}$/.test(rawMatch) ? rawMatch : null;

  return { tab, category, matchId };
}

/**
 * Builds a clean search string representing the current route state.
 * Omits defaults (`tab=home`, `category=ALL`, empty `match`) to keep URLs tidy.
 */
export function buildSearchFromRoute(route: AppRouteState): string {
  const params = new URLSearchParams();
  if (route.tab !== 'home') {
    params.set('tab', route.tab);
  }
  if (route.category && route.category !== ALL_CATEGORIES) {
    params.set('category', route.category);
  }
  if (route.matchId) {
    params.set('match', route.matchId);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function readCurrentRoute(): AppRouteState {
  if (typeof window === 'undefined') {
    return { tab: 'home', category: ALL_CATEGORIES, matchId: null };
  }
  return parseRouteFromSearch(window.location.search);
}

export function writeCurrentRoute(route: AppRouteState, replace = false): void {
  if (typeof window === 'undefined') return;
  const nextSearch = buildSearchFromRoute(route);
  const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;
  if (replace) {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }
}
