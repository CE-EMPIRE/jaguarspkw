/** Money of one hour of the day, by payment channel. */
export interface HourSales {
  cash: number;
  qr: number;
  other: number;
  orders: number;
}

export const hourTotal = (h: HourSales): number => h.cash + h.qr + h.other;

/** Index of the hour that sold the most, or -1 when nothing was sold. The earlier hour wins a tie. */
export function peakHour(hours: readonly HourSales[]): number {
  let best = -1;
  hours.forEach((h, i) => {
    if (hourTotal(h) > (best < 0 ? 0 : hourTotal(hours[best]))) best = i;
  });
  return best;
}

/** "19:00–20:00"; the last hour ends at 24:00. */
export function hourSpan(hour: number): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(hour)}:00–${two(hour + 1)}:00`;
}

/** Hour of the day in Bangkok, whatever the clock of the device says. */
export const bangkokHour = (now: Date): number => new Date(now.getTime() + 7 * 3_600_000).getUTCHours();
