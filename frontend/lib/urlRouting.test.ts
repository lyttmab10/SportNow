import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CATEGORIES } from './categoryScope.ts';
import { buildSearchFromRoute, parseRouteFromSearch } from './urlRouting.ts';

test('parseRouteFromSearch returns clean defaults for empty search', () => {
  assert.deepEqual(parseRouteFromSearch(''), {
    tab: 'home',
    category: ALL_CATEGORIES,
    matchId: null,
  });
});

test('parseRouteFromSearch parses valid tab, category, and matchId', () => {
  const result = parseRouteFromSearch('?tab=standings&category=%E0%B9%80%E0%B8%9F%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%9F%E0%B9%89%E0%B8%B2%E0%B9%80%E0%B8%81%E0%B8%A1%E0%B8%AA%E0%B9%8C&match=match_123');
  assert.equal(result.tab, 'standings');
  assert.equal(result.category, 'เฟื่องฟ้าเกมส์');
  assert.equal(result.matchId, 'match_123');
});

test('parseRouteFromSearch ignores invalid tab and unsafe matchId', () => {
  const result = parseRouteFromSearch('?tab=unknown&match=../hack');
  assert.equal(result.tab, 'home');
  assert.equal(result.matchId, null);
});

test('buildSearchFromRoute omits defaults and round-trips cleanly', () => {
  assert.equal(
    buildSearchFromRoute({ tab: 'home', category: ALL_CATEGORIES, matchId: null }),
    '',
  );

  const route = { tab: 'live' as const, category: 'พ.จ.น.ก', matchId: 'm-42' };
  const qs = buildSearchFromRoute(route);
  assert.deepEqual(parseRouteFromSearch(qs), route);
});
