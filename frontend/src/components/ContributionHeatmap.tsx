import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useI18n } from '../i18n/context';
import { formatDay, formatMonth, formatNumber, formatWeekday } from '../lib/format';
import { calendarCells, monthStarts } from '../lib/stats';
import type { ContributionDay } from '../services/api';

const CELL = 11;
const STEP = CELL + 2;
const LEFT = 30;
const TOP = 16;
const LEVELS = ['var(--track)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)', 'var(--heat-4)'];
const LABELED_WEEKDAYS = [1, 3, 5];
const EDGE = 90;

interface Hovered {
  day: ContributionDay;
  x: number;
  y: number;
  shift: string;
}

/** One column per week starting on Sunday, as on a GitHub profile. The table below it is the accessible twin. */
export function ContributionHeatmap({ days }: { days: ContributionDay[] }) {
  const { t, locale } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<Hovered | null>(null);

  const cells = calendarCells(days);
  const weeks = (cells.at(-1)?.week ?? 0) + 1;
  const width = LEFT + weeks * STEP;
  const height = TOP + 7 * STEP;

  // On a narrow screen the calendar scrolls, and the latest weeks matter most.
  useLayoutEffect(() => {
    if (scroller.current) {
      scroller.current.scrollLeft = scroller.current.scrollWidth;
    }
  }, [days]);

  const describe = (day: ContributionDay) =>
    t(day.count === 1 ? 'contributions.one' : 'contributions.many', { count: formatNumber(day.count, locale) });

  const track = (event: PointerEvent<SVGSVGElement>) => {
    const index = (event.target as Element).getAttribute('data-index');
    const box = frame.current?.getBoundingClientRect();
    if (index === null || !box) {
      setHovered(null);
      return;
    }
    const cell = (event.target as Element).getBoundingClientRect();
    const x = cell.left + cell.width / 2 - box.left;
    // Near an edge the tooltip opens inward, so it never leaves the panel.
    const shift = x < EDGE ? '-12px' : x > box.width - EDGE ? 'calc(-100% + 12px)' : '-50%';
    setHovered({ day: days[Number(index)], x, y: cell.top - box.top, shift });
  };

  return (
    <div
      ref={frame}
      className="relative"
      // A finger "leaves" as soon as it lifts, so after a tap the tooltip stays until the next tap or scroll.
      onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(null)}
    >
      <div ref={scroller} onScroll={() => setHovered(null)} className="overflow-x-auto">
        <svg
          role="img"
          aria-label={t('contributions.title')}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[680px]"
          onPointerOver={track}
        >
          {monthStarts(days).map(({ date, week }) => (
            <text key={date} x={LEFT + week * STEP} y={10} fontSize={9} fill="var(--muted)">
              {formatMonth(date, locale)}
            </text>
          ))}
          {LABELED_WEEKDAYS.map((weekday) => (
            <text key={weekday} x={0} y={TOP + weekday * STEP + 9} fontSize={9} fill="var(--muted)">
              {formatWeekday(weekday, locale)}
            </text>
          ))}
          {cells.map(({ day, week, weekday }, index) => (
            <rect
              key={day.date}
              data-index={index}
              data-level={day.level}
              x={LEFT + week * STEP}
              y={TOP + weekday * STEP}
              width={CELL}
              height={CELL}
              rx={2}
              fill={LEVELS[day.level]}
              className="hover:stroke-ink"
            />
          ))}
        </svg>
      </div>

      <div aria-hidden className="mt-2 flex items-center justify-end gap-1 text-xs text-ink-2">
        <span className="mr-1">{t('contributions.less')}</span>
        {LEVELS.map((color) => (
          <span key={color} className="size-2.5 rounded-[2px]" style={{ backgroundColor: color }} />
        ))}
        <span className="ml-1">{t('contributions.more')}</span>
      </div>

      {hovered && (
        <div
          data-testid="heatmap-tooltip"
          className="pointer-events-none absolute z-10 rounded-md border border-hairline bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg"
          style={{ left: hovered.x, top: hovered.y - 6, transform: `translate(${hovered.shift}, -100%)` }}
        >
          <p className="font-semibold text-ink tabular-nums">{describe(hovered.day)}</p>
          <p className="text-ink-2">{formatDay(hovered.day.date, locale, true)}</p>
        </div>
      )}
    </div>
  );
}
