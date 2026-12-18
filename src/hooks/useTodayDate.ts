import { useEffect, useState } from 'react';
import { getTodayInTimeZone } from '../core/dates';
import type { ISODateString } from '../core/types';

/**
 * Returns today's calendar date in the business timezone and checks every minute
 * so long-running open shop tabs roll over cleanly at Karachi midnight.
 */
export function useTodayDate(timeZone: string): ISODateString {
  const [today, setToday] = useState<ISODateString>(() => getTodayInTimeZone(new Date(), timeZone));

  useEffect(() => {
    setToday(getTodayInTimeZone(new Date(), timeZone));
    const timer = window.setInterval(() => {
      const next = getTodayInTimeZone(new Date(), timeZone);
      setToday((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [timeZone]);

  return today;
}
