import { localDate } from './date';
import type { Lesson, Payment } from './types';

export type CalendarView = 'day' | 'week' | 'month';
export type DateRange = { from: string; to: string };
export const paymentMethods: Payment['method'][] = ['cash', 'mobilepay', 'bank_transfer', 'card', 'other'];
export const paymentLabels: Record<Payment['method'], string> = {
  cash: 'Cash', mobilepay: 'MobilePay', bank_transfer: 'Bank transfer', card: 'Card', other: 'Other',
};
export const asDate = (date: string) => new Date(date + 'T12:00:00');
export function addDays(date: string, days: number) {
  const d = asDate(date);
  d.setDate(d.getDate() + days);
  return localDate(d);
}
export function shiftPeriod(date: string, view: CalendarView, offset: number) {
  if (view !== 'month') return addDays(date, offset * (view === 'week' ? 7 : 1));
  const d = asDate(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return localDate(d);
}
export function periodRange(date: string, view: CalendarView): DateRange {
  if (view === 'day') return { from: date, to: date };
  const d = asDate(date);
  if (view === 'week') {
    const from = addDays(date, -((d.getDay() + 6) % 7));
    return { from, to: addDays(from, 6) };
  }
  return {
    from: localDate(new Date(d.getFullYear(), d.getMonth(), 1)),
    to: localDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
}
export function daysInRange(range: DateRange) {
  const dates: string[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) dates.push(d);
  return dates;
}
export function monthGrid(date: string) {
  const range = periodRange(date, 'month');
  return daysInRange({from: periodRange(range.from, 'week').from, to: periodRange(range.to, 'week').to});
}
export const inRange = (iso: string, range: DateRange) => {
  const day = localDate(new Date(iso));
  return day >= range.from && day <= range.to;
};
export function periodTitle(date: string, view: CalendarView) {
  const d = asDate(date);
  if (view === 'day') return d.toLocaleDateString(undefined, {weekday:'short', day:'numeric', month:'short', year:'numeric'});
  if (view === 'month') return d.toLocaleDateString(undefined, {month:'long', year:'numeric'});
  const {from, to} = periodRange(date, view);
  return asDate(from).toLocaleDateString(undefined,{day:'numeric',month:'short'}) + ' – ' +
    asDate(to).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
}
export function paymentSummary(payments: Payment[], lessons: Lesson[], range: DateRange) {
  const received = payments.filter(p => inRange(p.paid_at, range));
  const scheduled = lessons.filter(l => inRange(l.starts_at, range));
  const completed = scheduled.filter(l => l.status === 'completed');
  const billable = scheduled.filter(l => l.status === 'completed' || l.status === 'scheduled');
  const paidByLesson = new Map<string, number>();
  for (const p of payments) paidByLesson.set(p.lesson_id, (paidByLesson.get(p.lesson_id) ?? 0) + p.amount_cents);
  return {
    received,
    total: received.reduce((n,p) => n + p.amount_cents, 0),
    byMethod: paymentMethods.map(method => {
      const rows = received.filter(p => p.method === method);
      return {method, count: rows.length, cents: rows.reduce((n,p) => n+p.amount_cents,0)};
    }),
    lessons: scheduled.length,
    completed: completed.length,
    cancelled: scheduled.filter(l => l.status === 'cancelled').length,
    noShow: scheduled.filter(l => l.status === 'no_show').length,
    planned: billable.reduce((n,l) => n+l.price_cents,0),
    outstanding: completed.reduce((n,l) => n+Math.max(0,l.price_cents-(paidByLesson.get(l.id)??0)),0),
  };
}
