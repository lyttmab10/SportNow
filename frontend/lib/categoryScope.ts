import {
  CATEGORY_PRESETS,
  getCategoryDisplayLabel,
  type Award,
  type Competition,
  type Match,
  type Team,
} from '../types.ts';

export const ALL_CATEGORIES = 'ทั้งหมด';

export function normalizeSelectedCategory(
  category: string,
  allowedCategories: readonly string[] = CATEGORY_PRESETS,
): string {
  const trimmed = (category || '').trim();
  if (!trimmed || trimmed === ALL_CATEGORIES) return ALL_CATEGORIES;
  return allowedCategories.includes(trimmed) ? trimmed : ALL_CATEGORIES;
}

export function formatScopeHeadingLabel(category: string): string {
  const trimmed = (category || '').trim();
  if (!trimmed || trimmed === ALL_CATEGORIES) return 'ทุกระดับการแข่งขัน';
  return getCategoryDisplayLabel(trimmed);
}

export function filterCompetitionsByCategory(
  competitions: Competition[],
  selectedCategory: string,
): Competition[] {
  if (!selectedCategory || selectedCategory === ALL_CATEGORIES) return competitions;
  return competitions.filter((c) => c.categoryType === selectedCategory);
}

export function filterMatchesByCategory(
  matches: Match[],
  selectedCategory: string,
): Match[] {
  if (!selectedCategory || selectedCategory === ALL_CATEGORIES) return matches;
  return matches.filter((m) => m.categoryType === selectedCategory);
}

export function filterTeamsByCategory(
  teams: Team[],
  competitions: Competition[],
  selectedCategory: string,
): Team[] {
  if (!selectedCategory || selectedCategory === ALL_CATEGORIES) return teams;
  const compCategoryMap = new Map(competitions.map((c) => [c.id, c.categoryType]));
  return teams.filter((t) => compCategoryMap.get(t.competitionId) === selectedCategory);
}

export function filterAwardsByCategory(
  awards: Award[],
  competitions: Competition[],
  selectedCategory: string,
): Award[] {
  if (!selectedCategory || selectedCategory === ALL_CATEGORIES) return awards;
  const compCategoryMap = new Map(competitions.map((c) => [c.id, c.categoryType]));
  return awards.filter((a) => compCategoryMap.get(a.competitionId) === selectedCategory);
}
