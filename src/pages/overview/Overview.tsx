import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { journal, useStore } from '@/lib/stores';
import { DAY0, MON, MONTHS, WEEKDAYS, WEEKDAYS_SHORT, daysInMonth, journalToday, pad, parseYmd, ymd } from '@/lib/dates';
import { MOODS, NOT_LOGGED_COLOR, iconSrc } from '@/lib/assets';
import { Check, ChevronLeft, ChevronRight } from '@/components/Icons';
import { usePortrait } from '@/lib/viewport';
import { useScrollIndicator } from '@/lib/scroll';
import { daysIn, habitStats, habitsFor, moodMix, rangeBounds, shiftAnchor, topMood, type DayInfo, type Range } from './stats';

const RANGES: Range[] = ['week', 'month', 'quarter', 'year'];
const RANGE_LABEL: Record<Range, string> = { week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' };
const MIX_LABELS = [...MOODS.map((m) => m.label), 'Not logged'];
const MIX_COLORS = [...MOODS.map((m) => m.color), NOT_LOGGED_COLOR];
const pct = (n: number) => Math.round(n * 100) + '%';

export default function Overview() {
  useStore(journal);
  const navigate = useNavigate();
  const params = useParams();
  const [search] = useSearchParams();
  const range: Range = RANGES.includes(params.range as Range) ? (params.range as Range) : 'month';
  const today = useMemo(journalToday, []);
  // Periods run from the one holding 1 October 2026 up to the one holding today.
  const asked = parseYmd(search.get('d')) ?? today;
  const anchor = asked < DAY0 ? DAY0 : asked > today ? today : asked;
  const [from, to] = rangeBounds(range, anchor);
  const atStart = from <= DAY0;
  const atEnd = to >= today;
  const portrait = usePortrait();
  // upright, the whole stage scrolls over the desk; sideways each page body scrolls on its paper
  const stageRef = useScrollIndicator<HTMLDivElement>('desk');
  const days = daysIn(from, to, today);
  const go = (r: Range, d: Date) => navigate(`/overview/${r}?d=${ymd(d)}`, { replace: true });
  const openDay = (d: DayInfo) => d.state === 'past' && navigate(`/journal?day=${d.key}`);

  const title =
    range === 'week'
      ? from.getMonth() === to.getMonth()
        ? `${from.getDate()} – ${to.getDate()} ${MON[to.getMonth()]} ${to.getFullYear()}`
        : `${from.getDate()} ${MON[from.getMonth()]} – ${to.getDate()} ${MON[to.getMonth()]} ${to.getFullYear()}`
      : range === 'month'
        ? `${MONTHS[from.getMonth()]} ${from.getFullYear()}`
        : range === 'quarter'
          ? `Q${Math.floor(from.getMonth() / 3) + 1} ${from.getFullYear()}`
          : String(from.getFullYear());

  const step = (n: number) => {
    if (n < 0 ? atStart : atEnd) return;
    go(range, shiftAnchor(range, anchor, n));
  };

  const props = { days, today, openDay, from };
  return (
    <div className={'app overview' + (portrait ? ' portrait' : '')}>
      {/* One top row: ‹ period › and the switch. No back button: the system's back returns to the Library or the journal. */}
      <h1 className="sr-only">Overview</h1>
      <div className="ov-controls">
        <div className="ov-period">
          <button className={'icon-btn' + (atStart ? ' off' : '')} type="button" aria-label={'Previous ' + range} aria-disabled={atStart} onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          <strong>{title}</strong>
          <button className={'icon-btn' + (atEnd ? ' off' : '')} type="button" aria-label={'Next ' + range} aria-disabled={atEnd} onClick={() => step(1)}>
            <ChevronRight />
          </button>
        </div>
        <nav className="ov-switch" aria-label="Overview period">
          <div className="tabs-inner" role="tablist">
            {RANGES.map((r) => (
              <button key={r} type="button" role="tab" className="tab" aria-selected={r === range} onClick={() => go(r, anchor)}>
                {RANGE_LABEL[r]}
              </button>
            ))}
          </div>
        </nav>
      </div>
      <div className="ov-stage" ref={stageRef}>
        <div className="ov-spread">
          <Page title="Mood">
            {range === 'week' && <WeekMood {...props} />}
            {range === 'month' && <MonthMood {...props} />}
            {range === 'quarter' && <QuarterMood {...props} />}
            {range === 'year' && <YearMood {...props} />}
          </Page>
          <Page title="Habits">
            <HabitsPage range={range} {...props} />
          </Page>
        </div>
      </div>
    </div>
  );
}

type P = { days: DayInfo[]; today: Date; openDay: (d: DayInfo) => void; from: Date };

/** The band stays put; the body scrolls inside the page if a period has more than fits. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  const bodyRef = useScrollIndicator<HTMLDivElement>('paper');
  return (
    <section className="ov-page" aria-label={title}>
      <div className="band">
        <h2>{title}</h2>
      </div>
      <div className="ov-body" ref={bodyRef}>{children}</div>
    </section>
  );
}

function MoodIcon({ d, size = 40 }: { d: DayInfo; size?: number }) {
  const m = d.entry.mood;
  const cls = 'emoji-circle' + (d.state === 'future' || d.state === 'pre' ? ' future' : m === null ? ' empty' : '') + (d.isToday ? ' today' : '');
  return (
    <span className={cls} style={{ width: size, height: size, borderRadius: size / 2 }}>
      {d.state === 'past' && m !== null && <img src={iconSrc(MOODS[m].icon)} alt={MOODS[m].label} />}
    </span>
  );
}

function MixList({ mix }: { mix: number[] }) {
  const max = Math.max(1, ...mix);
  return (
    <div className="flex flex-col gap-2">
      {mix.map((n, i) => (
        <div key={i} className="mix-row">
          {i < MOODS.length ? <img src={iconSrc(MOODS[i].icon)} alt="" /> : <span className="emoji-circle empty" style={{ width: 20, height: 20 }} />}
          <span>{MIX_LABELS[i]}</span>
          <span className="mix-bar">
            <span style={{ width: (n / max) * 100 + '%', background: MIX_COLORS[i] }} />
          </span>
          <span className="text-right tabular-nums">
            {n} {n === 1 ? 'day' : 'days'}
          </span>
        </div>
      ))}
    </div>
  );
}

function StackBar({ mix, height = 16 }: { mix: number[]; height?: number }) {
  const total = mix.reduce((a, b) => a + b, 0);
  return (
    <div className="stack-bar" style={{ height }} role="img" aria-label={mix.map((n, i) => `${MIX_LABELS[i]} ${n}`).join(', ')}>
      {total > 0 && mix.map((n, i) => n > 0 && <span key={i} style={{ width: (n / total) * 100 + '%', background: MIX_COLORS[i] }} />)}
    </div>
  );
}

function Legend({ mix, column }: { mix: number[]; column?: boolean }) {
  return (
    <div className={'legend' + (column ? ' flex-col' : '')}>
      {mix.map((n, i) => (
        <span key={i}>
          <i style={{ background: MIX_COLORS[i] }} />
          {MIX_LABELS[i]} {n}
        </span>
      ))}
    </div>
  );
}

// ─── mood pages ───────────────────────────────────────────────────────────────
/** "x of y days logged", counting only days from the journal start up to today. */
function Logged({ days }: { days: DayInfo[] }) {
  const past = days.filter((d) => d.state === 'past');
  const logged = past.filter((d) => d.entry.mood !== null).length;
  return (
    <p className="ov-note">
      {logged} of {past.length} {past.length === 1 ? 'day' : 'days'} logged
    </p>
  );
}

const isEmptyDay = (d: DayInfo) => d.state === 'past' && !d.isToday && d.entry.mood === null && !d.entry.habits_done.length;

function WeekMood({ days, openDay }: P) {
  const mix = moodMix(days);
  const empty = days.find(isEmptyDay);
  return (
    <>
      <div className="week-cols">
        {days.map((d) => (
          <button key={d.key} type="button" className={'week-col' + (d.state === 'pre' ? ' pre' : '')} disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()}>
            <span>{WEEKDAYS_SHORT[d.date.getDay()]}</span>
            <strong>{d.date.getDate()}</strong>
            {d.state === 'pre' ? <span className="before">Before</span> : <MoodIcon d={d} />}
            {d.isToday && <span className="tag">Today</span>}
          </button>
        ))}
      </div>
      <h3 className="ov-h">Mood mix</h3>
      <Logged days={days} />
      <MixList mix={mix} />
      {empty && <FillButton d={empty} openDay={openDay} />}
    </>
  );
}

function FillButton({ d, openDay }: { d: DayInfo; openDay: (d: DayInfo) => void }) {
  return (
    <button type="button" className="fill-btn" onClick={() => openDay(d)}>
      {WEEKDAYS[d.date.getDay()]} {pad(d.date.getDate())}/{pad(d.date.getMonth() + 1)} is still empty, fill it in
    </button>
  );
}

function MonthMood({ days, openDay }: P) {
  const lead = (days[0].date.getDay() + 6) % 7;
  const mix = moodMix(days);
  const empty = days.find(isEmptyDay);
  return (
    <>
      <div className="month-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => (
          <span key={i} className="cal-dow">{w}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={'p' + i} className="month-cell lead" />
        ))}
        {days.map((d) => {
          const m = d.entry.mood;
          const cls = 'month-cell' + (d.state === 'pre' ? ' pre' : d.state === 'future' ? ' future' : m === null ? ' empty' : '') + (d.isToday ? ' today' : '');
          return (
            <button key={d.key} type="button" className={cls} disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()}>
              <span>{d.date.getDate()}</span>
              {d.state === 'past' && m !== null && <img src={iconSrc(MOODS[m].icon)} alt={MOODS[m].label} />}
            </button>
          );
        })}
      </div>
      <h3 className="ov-h">Mood mix</h3>
      <Logged days={days} />
      <StackBar mix={mix} />
      <Legend mix={mix} />
      {empty && <FillButton d={empty} openDay={openDay} />}
    </>
  );
}

function QuarterMood({ days }: P) {
  const months = [0, 1, 2].map((i) => {
    const m = (days[0].date.getMonth() + i) % 12;
    return days.filter((d) => d.date.getMonth() === m);
  });
  return (
    <div className="q-cards">
      {months.map((md) => {
        const mix = moodMix(md);
        const top = topMood(mix);
        // every mood counts as logged, Sick included; only the last entry (not logged) is left out
        const logged = mix.slice(0, MOODS.length).reduce((a, b) => a + b, 0);
        const future = md.every((d) => d.state !== 'past');
        const name = MONTHS[md[0].date.getMonth()];
        return (
          <div key={name} className={'q-card' + (future ? ' future' : '')}>
            <strong>{name}</strong>
            {future ? (
              <span>Not yet</span>
            ) : (
              <>
                {top !== null && <img src={iconSrc(MOODS[top].icon)} alt="" width={34} height={34} />}
                <span>{top !== null ? 'Mostly ' + MOODS[top].label.toLowerCase() : 'Nothing logged'}</span>
                <div className="w-full">
                  <StackBar mix={mix} height={8} />
                </div>
                <span>{logged} days logged</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function YearMood({ days, openDay, from }: P) {
  const y = from.getFullYear();
  const byKey = new Map(days.map((d) => [d.key, d]));
  const mix = moodMix(days);
  const top = topMood(mix);
  return (
    <div className="year-wrap">
      <div className="pixels" role="grid" aria-label={`Year in pixels, ${y}`}>
        <span className="lbl" />
        {MON.map((m) => (
          <span key={m} className="lbl">{m[0]}</span>
        ))}
        {Array.from({ length: 31 }, (_, r) => (
          <PixelRow key={r} r={r} y={y} byKey={byKey} openDay={openDay} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="ov-h">Most common so far</h3>
        {top !== null ? (
          <div className="flex items-center gap-2">
            <img src={iconSrc(MOODS[top].icon)} alt="" width={34} height={34} />
            <strong>{MOODS[top].label}</strong>
          </div>
        ) : (
          <span>Nothing logged yet</span>
        )}
        <Legend mix={mix} column />
      </div>
    </div>
  );
}

function PixelRow({ r, y, byKey, openDay }: { r: number; y: number; byKey: Map<string, DayInfo>; openDay: (d: DayInfo) => void }) {
  return (
    <>
      <span className="lbl">{(r + 1) % 5 === 0 || r === 0 ? r + 1 : ''}</span>
      {Array.from({ length: 12 }, (_, m) => {
        if (r + 1 > daysInMonth(y, m)) return <span key={m} />;
        const d = byKey.get(`${y}-${pad(m + 1)}-${pad(r + 1)}`)!;
        if (d.state === 'pre') return <span key={m} className="px-pre" />;
        if (d.state === 'future') return <span key={m} className="px-future" />;
        const mood = d.entry.mood;
        return (
          <button
            key={m}
            type="button"
            aria-label={d.date.toDateString()}
            className={mood === null ? 'px-empty' : ''}
            style={mood !== null ? { background: MOODS[mood].color } : undefined}
            onClick={() => openDay(d)}
          />
        );
      })}
    </>
  );
}

// ─── habits page ──────────────────────────────────────────────────────────────
function Ring({ ratio }: { ratio: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={pct(ratio) + ' of habits done'}>
      <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(201,151,28,0.18)" strokeWidth="10" />
      <circle cx="44" cy="44" r={r} fill="none" stroke="#C9971C" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * ratio} ${c}`} transform="rotate(-90 44 44)" />
      <text x="44" y="49" textAnchor="middle" fontSize="17" fontWeight="700" fill="#3A2E0A">
        {pct(ratio)}
      </text>
    </svg>
  );
}

function HabitsPage({ range, days, openDay }: P & { range: Range }) {
  const habits = habitsFor(days);
  const s = habitStats(days, habits);
  // The name sits in its own span so that a name too long for its column ends in an ellipsis.
  const HName = ({ i }: { i: number }) => (
    <span className="hname" style={weekOrder(i, 0)}>
      <img src={iconSrc(habits[i].icon)} alt="" />
      <span className="hname-text">{habits[i].name}</span>
    </span>
  );
  return (
    <>
      <div className="ring-row">
        <Ring ratio={s.ratio} />
        <div>
          <p>
            <b>{s.total}</b> of {s.possible} check-ins so far
          </p>
          {s.best && (
            <p>
              Best: <b>{s.best.habit.name}</b> ({s.best.done}/{s.best.of})
            </p>
          )}
          {s.weakest && (
            <p>
              Needs love: <b>{s.weakest.habit.name}</b> ({s.weakest.done}/{s.weakest.of})
            </p>
          )}
        </div>
      </div>

      {range === 'week' && (
        <div className="hgrid week">
          <span className="corner" />
          {days.map((d) => (
            <span key={d.key} className="text-center text-xs" style={{ color: '#6B5414' }}>
              {WEEKDAYS_SHORT[d.date.getDay()][0]}
            </span>
          ))}
          <span className="corner" />
          {habits.map((h, i) => (
            <HabitWeekRow key={h.id} i={i} HName={HName} days={days} habitId={h.id} done={s.per[i].done} of={s.per[i].of} openDay={openDay} />
          ))}
        </div>
      )}

      {range === 'month' && (
        <div className="flex flex-col gap-3">
          {habits.map((h, i) => (
            <div key={h.id} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <HName i={i} />
                <span className="cnt font-semibold tabular-nums">
                  {s.per[i].done}/{s.per[i].of}
                </span>
              </div>
              <div className="sq-row">
                {days.map((d) => (
                  <span key={d.key} title={d.date.toDateString()} className={'sq' + (d.state === 'pre' ? ' pre' : d.state === 'future' ? ' future' : d.entry.habits_done.includes(h.id) ? ' on' : '')} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {range === 'quarter' && <QuarterTable days={days} habits={habits} HName={HName} />}

      {range === 'year' && (
        <div className="hgrid" style={{ gridTemplateColumns: '1.4fr auto 44px' }}>
          {habits.map((h, i) => (
            <YearHabitRow key={h.id} i={i} HName={HName} days={days} habitId={h.id} done={s.per[i].done} />
          ))}
        </div>
      )}
    </>
  );
}

type HN = (p: { i: number }) => ReactNode;

/**
 * Where a piece of habit row `i` goes when the Week grid is narrow (a phone).
 * There the grid is seven day columns, and each habit takes two lines: its name
 * (0) and total (1) on the first, its seven day dots (2) on the second. The
 * stylesheet reads --o only at that width; wider, the pieces keep their own
 * order, name then dots then total, on one line.
 */
const weekOrder = (i: number, piece: 0 | 1 | 2) => ({ '--o': (i + 1) * 3 + piece }) as CSSProperties;

function HabitWeekRow({ i, HName, days, habitId, done, of, openDay }: { i: number; HName: HN; days: DayInfo[]; habitId: string; done: number; of: number; openDay: (d: DayInfo) => void }) {
  return (
    <>
      <HName i={i} />
      {days.map((d) => {
        const on = d.state === 'past' && d.entry.habits_done.includes(habitId);
        return (
          <button key={d.key} type="button" className="hday border-none bg-transparent p-0" disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()} style={weekOrder(i, 2)}>
            <span className={'tick ' + (on ? 'on' : d.state === 'past' ? 'off' : d.state)}>{on && <Check size={14} />}</span>
          </button>
        );
      })}
      <span className="cnt" style={weekOrder(i, 1)}>
        {done}/{of}
      </span>
    </>
  );
}

function QuarterTable({ days, habits, HName }: { days: DayInfo[]; habits: ReturnType<typeof habitsFor>; HName: HN }) {
  const months = [0, 1, 2].map((k) => days.filter((d) => d.date.getMonth() === (days[0].date.getMonth() + k) % 12));
  return (
    <div className="hgrid" style={{ gridTemplateColumns: '1.4fr repeat(3, 1fr) 54px' }}>
      <span />
      {months.map((md) => (
        <span key={md[0].key} className="text-xs font-semibold" style={{ color: '#6B5414' }}>
          {MON[md[0].date.getMonth()]}
        </span>
      ))}
      <span className="text-xs font-semibold text-right" style={{ color: '#6B5414' }}>
        Total
      </span>
      {habits.map((h, i) => {
        const total = days.filter((d) => d.state === 'past' && d.entry.habits_done.includes(h.id)).length;
        return (
          <QuarterRow key={h.id} i={i} HName={HName} months={months} habitId={h.id} total={total} />
        );
      })}
    </div>
  );
}

function QuarterRow({ i, HName, months, habitId, total }: { i: number; HName: HN; months: DayInfo[][]; habitId: string; total: number }) {
  return (
    <>
      <HName i={i} />
      {months.map((md) => {
        const past = md.filter((d) => d.state === 'past');
        const done = past.filter((d) => d.entry.habits_done.includes(habitId)).length;
        const r = past.length ? done / past.length : 0;
        return (
          <span key={md[0].key} className="flex flex-col gap-1 pr-2">
            <span className="tabular-nums">{past.length ? pct(r) : '–'}</span>
            <span className="mix-bar" style={{ height: 6 }}>
              <span style={{ width: r * 100 + '%', background: '#C9971C' }} />
            </span>
          </span>
        );
      })}
      <span className="cnt">{total} d</span>
    </>
  );
}

function YearHabitRow({ i, HName, days, habitId, done }: { i: number; HName: HN; days: DayInfo[]; habitId: string; done: number }) {
  return (
    <>
      <HName i={i} />
      <span className="bars12" aria-hidden="true">
        {Array.from({ length: 12 }, (_, m) => {
          const inMonth = days.filter((d) => d.date.getMonth() === m);
          const past = inMonth.filter((d) => d.state === 'past');
          if (!past.length) return <span key={m} className={inMonth.some((d) => d.state === 'future') ? 'future' : 'pre'} />;
          const r = past.filter((d) => d.entry.habits_done.includes(habitId)).length / past.length;
          return <span key={m} style={{ height: Math.max(1, r * 34) }} title={`${MON[m]}: ${pct(r)}`} />;
        })}
      </span>
      <span className="cnt">{done} d</span>
    </>
  );
}
