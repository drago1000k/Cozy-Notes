import { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getInitialDate(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
  return d;
}

export default function InlineDateTimePicker({ value, color, onDone, onCancel, draftRef }) {
  const initial = useMemo(() => getInitialDate(value), [value]);

  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedDay, setSelectedDay] = useState({
    year: initial.getFullYear(),
    month: initial.getMonth(),
    day: initial.getDate(),
  });
  const [hour, setHour] = useState(initial.getHours());
  const [minute, setMinute] = useState(initial.getMinutes());

  // Expose live draft timestamp so submitting the parent modal directly
  // auto-commits the selected date/time without requiring clicking "Done" first.
  useEffect(() => {
    if (!draftRef) return;
    const safeHour = Math.max(0, Math.min(23, Number(hour) || 0));
    const safeMinute = Math.max(0, Math.min(59, Number(minute) || 0));
    const draftDate = new Date(
      selectedDay.year,
      selectedDay.month,
      selectedDay.day,
      safeHour,
      safeMinute,
      0,
      0
    );
    draftRef.current = draftDate.getTime();
    return () => {
      draftRef.current = null;
    };
  }, [selectedDay, hour, minute, draftRef]);

  const today = useMemo(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
  }, []);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleCommit = () => {
    const safeHour = Math.max(0, Math.min(23, Number(hour) || 0));
    const safeMinute = Math.max(0, Math.min(59, Number(minute) || 0));
    const result = new Date(
      selectedDay.year,
      selectedDay.month,
      selectedDay.day,
      safeHour,
      safeMinute,
      0,
      0
    );
    onDone(result.getTime());
  };

  const clampHour = (raw) => {
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) return setHour(0);
    setHour(Math.max(0, Math.min(23, n)));
  };

  const clampMinute = (raw) => {
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) return setMinute(0);
    setMinute(Math.max(0, Math.min(59, n)));
  };

  return (
    <div className="pt-2.5 flex flex-col gap-2.5">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Previous month"
          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-0 bg-transparent touch-manipulation"
          style={{ color: color.accent }}
        >
          <ChevronLeft size={16} />
        </button>
        <span
          className="text-xs font-bold font-['Nunito'] tracking-wide"
          style={{ color: color.accent }}
        >
          {monthLabel}
        </span>
        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Next month"
          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-0 bg-transparent touch-manipulation"
          style={{ color: color.accent }}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((w, i) => (
          <span
            key={i}
            className="text-xs font-bold font-['Nunito'] select-none"
            style={{ color: '#524943' }}
          >
            {w}
          </span>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {calendarCells.map((dayNum, idx) => {
          if (dayNum === null) {
            return <span key={`empty-${idx}`} className="h-7" />;
          }
          const isSelected =
            selectedDay.year === viewYear &&
            selectedDay.month === viewMonth &&
            selectedDay.day === dayNum;
          const isToday =
            today.year === viewYear &&
            today.month === viewMonth &&
            today.day === dayNum;

          return (
            <button
              key={dayNum}
              type="button"
              onClick={() =>
                setSelectedDay({ year: viewYear, month: viewMonth, day: dayNum })
              }
              aria-pressed={isSelected}
              className="h-7 w-7 mx-auto rounded-full text-xs font-semibold font-['Nunito'] cursor-pointer touch-manipulation transition-colors tabular-nums"
              style={{
                background: isSelected ? color.accent : 'transparent',
                color: isSelected ? '#FFFFFF' : '#2C1E14',
                border:
                  isToday && !isSelected
                    ? `1.5px solid ${color.accent}70`
                    : '1.5px solid transparent',
              }}
            >
              {dayNum}
            </button>
          );
        })}
      </div>

      {/* Clean inline time selector (24h numeric inputs — text-base on mobile prevents iOS auto-zoom) */}
      <div
        className="flex items-center justify-between gap-2 pt-2"
        style={{ borderTop: `1px solid ${color.accent}20` }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="text-xs font-bold font-['Nunito']"
            style={{ color: color.accent }}
          >
            Time
          </span>
          <input
            type="number"
            min={0}
            max={23}
            value={pad2(hour)}
            onChange={(e) => clampHour(e.target.value)}
            aria-label="Hour (00 to 23)"
            className="w-12 h-8 text-center text-base md:text-xs font-bold font-['Nunito'] rounded-lg outline-none bg-transparent tabular-nums touch-manipulation"
            style={{
              color: '#2C1E14',
              border: `1px solid ${color.accent}40`,
            }}
          />
          <span className="text-xs font-bold" style={{ color: '#2C1E14' }}>
            :
          </span>
          <input
            type="number"
            min={0}
            max={59}
            value={pad2(minute)}
            onChange={(e) => clampMinute(e.target.value)}
            aria-label="Minute (00 to 59)"
            className="w-12 h-8 text-center text-base md:text-xs font-bold font-['Nunito'] rounded-lg outline-none bg-transparent tabular-nums touch-manipulation"
            style={{
              color: '#2C1E14',
              border: `1px solid ${color.accent}40`,
            }}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold font-['Nunito'] px-2.5 h-8 rounded-full bg-transparent border-0 cursor-pointer touch-manipulation"
            style={{ color: '#524943' }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCommit}
            className="text-xs font-bold font-['Nunito'] px-3.5 h-8 rounded-full border-0 cursor-pointer touch-manipulation"
            style={{
              background: color.accent,
              color: '#FFFFFF',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
