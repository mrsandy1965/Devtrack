import { localDay, shiftDays } from '../utils/dates';

const WEEKS = 13;
const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

/** One column a week, Monday first, ending with the current week. */
export default function Heatmap({ days, unit }: { days: { _id: string; count: number; commits?: number }[]; unit: 'log' | 'commit' }) {
  const values = new Map(days.map((d) => [d._id, unit === 'commit' ? d.commits || 0 : d.count]));
  const sinceMonday = (new Date().getDay() + 6) % 7;
  const cells = Array.from({ length: (WEEKS - 1) * 7 + sinceMonday + 1 }, (_, i, ) => {
    const day = localDay(shiftDays(i - (WEEKS - 1) * 7 - sinceMonday));
    return { day, value: values.get(day) || 0 };
  });
  const total = cells.reduce((sum, c) => sum + c.value, 0);

  return (
    <div className="heatmap-grid" role="img" aria-label={`${total} ${unit}s in the last ${WEEKS} weeks`}>
      {cells.map((c) => (
        <div key={c.day} className={`heatmap-cell level-${level(c.value)}`} title={`${c.day}: ${c.value} ${unit}${c.value === 1 ? '' : 's'}`} />
      ))}
    </div>
  );
}
