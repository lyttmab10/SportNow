import { getCleanTeamLevelLabel } from '../lib/teamFilter.ts';
import { CATEGORY_PRESETS, getCategoryShortScope } from '../types.ts';

export function getCategoryFilterLabel(cat: string): string {
  if (cat === 'ทั้งหมด') return 'ทั้งหมด';
  const clean = getCleanTeamLevelLabel(cat);
  const scope = getCategoryShortScope(cat);
  return clean === scope ? 'มรภ.นครปฐม' : clean;
}

interface CategoryFilterBarProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  categories?: readonly string[];
  ariaLabel?: string;
}

export function CategoryFilterBar({
  selectedCategory,
  onSelectCategory,
  categories = CATEGORY_PRESETS,
  ariaLabel = 'เลือกระดับการแข่งขัน',
}: CategoryFilterBarProps) {
  const options = ['ทั้งหมด', ...categories];

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5"
    >
      {options.map((cat) => {
        const active = selectedCategory === cat;
        return (
          <button
            key={cat}
            type="button"
            onClick={() => onSelectCategory(cat)}
            className={`min-h-[40px] sm:min-h-[38px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? 'bg-[#94262E] text-white'
                : 'bg-[#F3ECEC] border border-[#D3C4C6] text-[#4A3A3D] hover:bg-[#EAE0E1] hover:text-[#762027]'
            }`}
          >
            {getCategoryFilterLabel(cat)}
          </button>
        );
      })}
    </div>
  );
}
