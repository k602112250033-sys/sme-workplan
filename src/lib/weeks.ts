// Week utilities — weeks run Monday→Sunday, labelled like the Excel: "W3-9"
export interface WeekCol {
  weekKey: string; // Monday, yyyy-mm-dd
  label: string; // "W3-9"
  monthKey: string; // "2026-08"
  monthLabel: string; // "Aug"
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function isValidDateStr(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function toDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - dow);
  return x;
}

export function weekKeyOf(dateStr: string): string {
  return fmtDate(mondayOf(toDate(dateStr)));
}

export function buildWeeks(minDate: string, maxDate: string): WeekCol[] {
  let start = mondayOf(toDate(minDate));
  const end = toDate(maxDate);
  const cols: WeekCol[] = [];
  while (start <= end && cols.length < 60) {
    const sun = new Date(start);
    sun.setDate(sun.getDate() + 6);
    cols.push({
      weekKey: fmtDate(start),
      label: `W${start.getDate()}-${sun.getDate()}`,
      monthKey: fmtDate(start).slice(0, 7),
      monthLabel: MONTHS[start.getMonth()],
    });
    start = new Date(start);
    start.setDate(start.getDate() + 7);
  }
  return cols;
}

export function isWeekInRange(weekKey: string, startDate: string | null, endDate: string | null): boolean {
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) return false;
  const ws = weekKey;
  const weDate = toDate(weekKey);
  weDate.setDate(weDate.getDate() + 6);
  const we = fmtDate(weDate);
  return ws <= endDate && we >= startDate;
}

export function currentWeekKey(): string {
  return fmtDate(mondayOf(new Date()));
}

export function fmtVi(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

/** dd-MMM, không hiển thị năm — dùng cho cột Start/End trên grid */
export function fmtShort(dateStr: string | null | undefined): string {
  if (!dateStr || !isValidDateStr(dateStr)) return "—";
  const [, m, d] = dateStr.split("-");
  return `${Number(d)}-${MONTHS[Number(m) - 1]}`;
}

export function todayStr(): string {
  return fmtDate(new Date());
}

export function isOverdue(endDate: string | null, status: string): boolean {
  if (!isValidDateStr(endDate)) return false;
  if (status === "Done" || status === "Closed") return false;
  return endDate < todayStr();
}

/** Màu thanh Gantt trên ô tuần theo trạng thái; phần tương lai (chưa tới hạn) của task chưa xong = planned xanh dương */
export function barClass(status: string, weekKey: string): string {
  const today = currentWeekKey();
  switch (status) {
    case "Done":
      return "bg-emerald-500/15";
    case "Closed":
      return "bg-stone-400/15";
    case "Delayed":
      return weekKey <= today ? "bg-red-500/15" : "bg-sky-400/15";
    case "In progress":
      return weekKey <= today ? "bg-violet-500/20" : "bg-sky-400/15";
    default:
      // Not started / Pending → toàn bộ là planned
      return "bg-sky-400/20";
  }
}
