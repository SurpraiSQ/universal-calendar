export const localDate = (d: Date) => {
 const y = d.getFullYear();
 const m = String(d.getMonth() + 1).padStart(2, '0');
 const day = String(d.getDate()).padStart(2, '0');
 return `${y}-${m}-${day}`;
};
export const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`;
export const timeString = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
export const isValidDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + 'T12:00:00').getTime()) && localDate(new Date(s + 'T12:00:00')) === s;
export const moneyToCents = (input: string) => {
 const parsed = Number(input.replace(',', '.'));
 return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
};
