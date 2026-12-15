import { useState } from 'react';
import { useContributions } from '../hooks/useGitHubData';
import { useI18n } from '../i18n/context';
import { formatDay, formatNumber } from '../lib/format';
import { contributionStats } from '../lib/stats';
import { ApiError, type ContributionCalendar } from '../services/api';
import { ContributionHeatmap } from './ContributionHeatmap';
import { DataTable, EmptyState, ErrorNotice, Panel, PanelSkeleton } from './ui';

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold text-ink">{value}</dd>
      {hint && <dd className="text-xs text-ink-2">{hint}</dd>}
    </div>
  );
}

function ContributionStats({ calendar }: { calendar: ContributionCalendar }) {
  const { t, locale } = useI18n();
  const { activeDays, longest, current, best } = contributionStats(calendar.days);
  const day = (date: string) => formatDay(date, locale, true);
  const streak = (days: number) => t(days === 1 ? 'contributions.day' : 'contributions.days', { count: formatNumber(days, locale) });

  return (
    <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-hairline pt-4 sm:grid-cols-4">
      {/* A finished year has no streak still running. */}
      {calendar.year === null && (
        <Stat
          label={t('contributions.currentStreak')}
          value={streak(current.days)}
          hint={current.days > 0 ? t('contributions.since', { date: day(current.from) }) : undefined}
        />
      )}
      <Stat
        label={t('contributions.longestStreak')}
        value={streak(longest.days)}
        hint={longest.days > 1 ? `${day(longest.from)} – ${day(longest.to)}` : undefined}
      />
      <Stat
        label={t('contributions.activeDays')}
        value={formatNumber(activeDays, locale)}
        hint={t('contributions.ofDays', { total: formatNumber(calendar.days.length, locale) })}
      />
      {best && <Stat label={t('contributions.bestDay')} value={formatNumber(best.count, locale)} hint={day(best.date)} />}
    </dl>
  );
}

export function ContributionPanel({ username }: { username: string }) {
  const { t, locale } = useI18n();
  const [year, setYear] = useState<number | null>(null);
  const query = useContributions(username, year);
  const title = t('contributions.title');

  if (query.isPending) {
    return <PanelSkeleton title={title} height="h-64" />;
  }

  if (query.isError) {
    const needsToken = query.error instanceof ApiError && query.error.code === 'token_required';
    return (
      <Panel title={title}>
        {needsToken ? (
          <EmptyState>{t('error.token_required')}</EmptyState>
        ) : (
          <ErrorNotice error={query.error} username={username} onRetry={() => query.refetch()} />
        )}
      </Panel>
    );
  }

  const calendar = query.data;
  const total = formatNumber(calendar.totalContributions, locale);

  return (
    <Panel
      title={title}
      subtitle={
        calendar.year === null
          ? t('contributions.recent', { count: total })
          : t('contributions.inYear', { count: total, year: calendar.year })
      }
      action={
        <select
          aria-label={t('contributions.period')}
          value={year ?? ''}
          onChange={(event) => setYear(event.target.value ? Number(event.target.value) : null)}
          className="h-9 rounded-md border border-hairline bg-page px-2.5 text-sm text-ink focus:outline-2 focus:outline-series-1"
        >
          <option value="">{t('contributions.last12Months')}</option>
          {calendar.years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      }
    >
      {/* The previous period stays visible, dimmed, while the next one loads, so the page doesn't jump. */}
      <div aria-busy={query.isPlaceholderData} className={query.isPlaceholderData ? 'opacity-50 transition-opacity' : ''}>
        <ContributionHeatmap days={calendar.days} />
        <ContributionStats calendar={calendar} />
        <DataTable
          headers={[t('chart.date'), t('contributions.title')]}
          rows={calendar.days
            .filter((day) => day.count > 0)
            .map((day) => [formatDay(day.date, locale, true), formatNumber(day.count, locale)])}
        />
      </div>
    </Panel>
  );
}
