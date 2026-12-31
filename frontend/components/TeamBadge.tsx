import { getTeamMeta } from '../lib/teamMeta.ts';

interface TeamBadgeProps {
  name: string;
  colorCode?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function TeamBadge({ name, colorCode, size = 'md', className = '' }: TeamBadgeProps) {
  const meta = getTeamMeta(name, colorCode);

  if (meta.badgeCode) {
    const sizeCls =
      size === 'sm'
        ? 'min-w-[30px] px-1.5 py-[2px] text-[10px]'
        : 'min-w-[38px] px-2 py-[3px] text-[11px]';
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md font-bold leading-none tracking-tight whitespace-nowrap shrink-0 ${sizeCls} ${className}`}
        style={{
          backgroundColor: meta.badgeBg || '#F8F1F2',
          color: meta.badgeText || '#9B2830',
        }}
        title={meta.fullName}
      >
        {meta.badgeCode}
      </span>
    );
  }

  const dotSize = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  return (
    <span
      className={`inline-block rounded-sm shrink-0 border ${dotSize} ${className}`}
      style={{
        backgroundColor: meta.swatchColor,
        borderColor: meta.swatchBorder,
      }}
      title={meta.fullName}
      aria-hidden="true"
    />
  );
}
