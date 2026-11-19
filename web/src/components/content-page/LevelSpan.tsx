// The signature of every content page: Soores' five levels (Newcomer → Expert) as a ladder, with the stretch this
// item covers filled in its subject's hue. It answers a learner's first question ("is this for me?") at a glance.
// No hooks: Server and Client Components both render it.

import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { EntryLevel, ExitLevel } from '@/lib/api/types';
import { levelLabel, levelRank } from '@/lib/format/level';

const LEVELS = ['NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT'] as const;

export function LevelSpan({
  entry,
  exit,
  levels,
  label,
}: {
  entry: EntryLevel;
  exit: ExitLevel;
  levels: Messages['level'];
  label: string; // "From {entry} to {exit}"
}) {
  const from = levelRank(entry);
  const to = levelRank(exit);
  const spoken = interpolate(label, { entry: levelLabel(entry, levels), exit: levelLabel(exit, levels) });

  return (
    <div className="grid gap-1.5">
      <p className="sr-only">{spoken}</p>
      <ol aria-hidden className="grid grid-cols-5 gap-1">
        {LEVELS.map((level, rank) => {
          const covered = rank >= from && rank <= to;
          const end = rank === from || rank === to;
          return (
            <li key={level} className="grid gap-1.5">
              <span
                className={`h-2 rounded-full ${covered ? 'bg-[oklch(var(--tint-ink)_var(--hue,250))]' : 'bg-muted'} ${
                  rank === from ? 'rounded-s-full' : ''
                }`}
              />
              <span
                className={`truncate text-xs ${end && covered ? 'font-semibold text-foreground' : covered ? 'text-foreground/80' : 'text-muted-foreground'}`}
              >
                {levelLabel(level, levels)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
