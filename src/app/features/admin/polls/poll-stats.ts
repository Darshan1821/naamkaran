import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { Poll, PollName, Vote } from '../../../core/models/poll.model';
import { ThemeService } from '../../../core/services/theme.service';
import { formatDate } from '../../../core/utils/date-utils';
import { maskEmail } from '../../../core/utils/name-utils';
import { prefersReducedMotion } from '../../../core/utils/motion';
import { computeTally, medal } from '../../../core/utils/tally';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { RelativeTimePipe } from '../../../shared/pipes/relative-time.pipe';
import { downloadPollSpreadsheet } from './poll-export';

const TOP_COLORS = ['#E8A33D', '#E9A6A6', '#8FB9A8'];
const OTHER_COLOR = 'rgba(143, 120, 150, 0.45)';
const DOUGHNUT_COLORS = ['#E8A33D', '#E9A6A6', '#8FB9A8', '#A9C8E8', '#C9A9D6', 'rgba(143,120,150,.35)'];

/** Charts + leaderboard + activity feed for one poll (live; computed client-side from votes). */
@Component({
  selector: 'app-poll-stats',
  imports: [BaseChartDirective, MatButtonModule, MatTableModule, MatIconModule, EmptyState, RelativeTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poll-stats.html',
  styleUrl: './poll-stats.scss',
})
export class PollStats {
  private readonly theme = inject(ThemeService);

  readonly poll = input.required<Poll>();
  readonly names = input.required<readonly PollName[]>();
  readonly votes = input.required<readonly Vote[]>();
  /** B2: 'round 1' / 'final round' on two-round polls (for the download). */
  readonly roundLabel = input('');

  protected readonly medal = medal;
  protected readonly columns = ['rank', 'name', 'meaning', 'votes', 'pct', 'match'];

  protected readonly tally = computed(() => computeTally(this.names(), this.votes(), true));
  private readonly ink = computed(() => (this.theme.mode() === 'dark' ? '#e9dcea' : '#3b2a3f'));
  private readonly grid = computed(() => (this.theme.mode() === 'dark' ? 'rgba(255,255,255,.08)' : 'rgba(59,42,63,.08)'));
  private readonly animation = prefersReducedMotion() ? false : undefined;

  protected readonly barHeight = computed(() => Math.max(180, this.tally().rows.length * 34 + 40));

  protected readonly barData = computed<ChartData<'bar'>>(() => {
    const rows = this.tally().rows;
    return {
      labels: rows.map((r) => `${medal(r.rank, r.votes)} ${r.name.name}${r.name.isActive ? '' : ' (hidden)'}`.trim()),
      datasets: [
        {
          data: rows.map((r) => r.votes),
          label: 'Votes',
          backgroundColor: rows.map((r) => (r.votes > 0 && r.rank <= 3 ? TOP_COLORS[r.rank - 1] : OTHER_COLOR)),
          borderRadius: 8,
          barThickness: 22,
        },
      ],
    };
  });

  protected readonly barOptions = computed<ChartOptions<'bar'>>(() => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: this.animation,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.parsed.x} votes` } } },
    scales: {
      x: { beginAtZero: true, ticks: { precision: 0, color: this.ink() }, grid: { color: this.grid() } },
      y: { ticks: { color: this.ink(), font: { size: 13, weight: 600 } }, grid: { display: false } },
    },
  }));

  protected readonly lineData = computed<ChartData<'line'>>(() => {
    const times = this.votes()
      .map((v) => v.createdAt?.getTime())
      .filter((t): t is number => typeof t === 'number')
      .sort((a, b) => a - b);
    if (!times.length) return { labels: [], datasets: [] };
    const hourly = times[times.length - 1] - times[0] < 48 * 3600_000;
    const bucket = (t: number): number => {
      const d = new Date(t);
      if (hourly) d.setMinutes(0, 0, 0);
      else d.setHours(0, 0, 0, 0);
      return d.getTime();
    };
    const counts = new Map<number, number>();
    times.forEach((t) => counts.set(bucket(t), (counts.get(bucket(t)) ?? 0) + 1));
    const keys = [...counts.keys()].sort((a, b) => a - b);
    let running = 0;
    const data = keys.map((k) => (running += counts.get(k) ?? 0));
    const labels = keys.map((k) =>
      hourly
        ? new Date(k).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric' })
        : formatDate(new Date(k), { day: 'numeric', month: 'short' }),
    );
    return {
      labels,
      datasets: [
        {
          data,
          label: 'Total votes',
          fill: true,
          tension: 0.35,
          borderColor: '#E8A33D',
          backgroundColor: 'rgba(232,163,61,.18)',
          pointBackgroundColor: '#E8A33D',
          pointRadius: 3,
        },
      ],
    };
  });

  protected readonly lineOptions = computed<ChartOptions<'line'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: this.animation,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: this.ink(), maxRotation: 0, autoSkip: true }, grid: { display: false } },
      y: { beginAtZero: true, ticks: { precision: 0, color: this.ink() }, grid: { color: this.grid() } },
    },
  }));

  protected readonly doughnutData = computed<ChartData<'doughnut'>>(() => {
    const rows = this.tally().rows.filter((r) => r.votes > 0);
    const top = rows.slice(0, 5);
    const others = rows.slice(5).reduce((s, r) => s + r.votes, 0);
    const labels = top.map((r) => r.name.name);
    const data = top.map((r) => r.votes);
    if (others > 0) {
      labels.push('Others');
      data.push(others);
    }
    return { labels, datasets: [{ data, backgroundColor: DOUGHNUT_COLORS, borderWidth: 0, hoverOffset: 6 }] };
  });

  protected readonly doughnutOptions = computed<ChartOptions<'doughnut'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: this.animation,
    cutout: '62%',
    plugins: { legend: { position: 'bottom', labels: { color: this.ink(), usePointStyle: true, padding: 14 } } },
  }));

  protected readonly activity = computed(() => {
    const byId = new Map(this.names().map((n) => [n.id, n.name]));
    return [...this.votes()]
      .sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now()))
      .slice(0, 12)
      .map((v) => ({
        id: v.id,
        who: v.displayName || 'Someone',
        email: v.source === 'proxy' ? `recorded by ${v.recordedByName || 'an admin'}` : maskEmail(v.email),
        photo: v.photoURL,
        picks: v.nameIds.map((id) => byId.get(id)).filter((n): n is string => !!n),
        at: v.createdAt,
      }));
  });

  /** Summary, results and voters as one .xlsx file. */
  protected download(): void {
    downloadPollSpreadsheet(this.poll(), this.names(), this.votes(), this.roundLabel());
  }
}
