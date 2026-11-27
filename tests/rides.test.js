// Arrival alert threshold, live-share links, and the My trips monthly totals.
import { describe, expect, it } from 'vitest';
import { shouldAlert } from '../src/lib/arrivalAlert.js';
import { monthTotals, followLink, GOOD_TAGS, BAD_TAGS } from '../src/lib/rides.js';

describe('arrival alert', () => {
  it('fires only when the next jeepney is within the chosen minutes', () => {
    expect(shouldAlert(4, 5)).toBe(true);
    expect(shouldAlert(5, 5)).toBe(true);
    expect(shouldAlert(6, 5)).toBe(false);
    expect(shouldAlert(0, 2)).toBe(true);
    expect(shouldAlert(1, 0)).toBe(false); // off
    expect(shouldAlert(null, 5)).toBe(false); // no jeepney coming
  });
});

describe('share my trip live', () => {
  it('makes a link that opens the follow page', () => {
    expect(followLink('abc-123')).toMatch(/\/#\/follow\/abc-123$/);
  });
});

describe('ride rating tags', () => {
  it('match the tags the database accepts', () => {
    expect(Object.keys({ ...GOOD_TAGS, ...BAD_TAGS }).sort()).toEqual(['clean', 'fare', 'friendly', 'overcharged', 'overloaded', 'reckless', 'rude', 'safe', 'waited']);
  });
});

describe('my trips', () => {
  const at = (iso) => new Date(iso).getTime();
  const trips = [
    { at: at('2026-11-26T23:30:00Z'), fare: 13 }, // Nov 27 in Manila
    { at: at('2026-11-02T01:00:00Z'), fare: 27.5, minutes: 38 },
    { at: at('2026-10-31T17:00:00Z'), fare: 15 }, // Nov 1, 1 AM in Manila
    { at: at('2026-10-30T02:00:00Z'), fare: 40 }, // October
  ];

  it('adds up one month in Philippine time', () => {
    const m = monthTotals(trips, new Date('2026-11-15T04:00:00Z'));
    expect(m).toEqual({ month: '2026-11', trips: 3, fare: 55.5, minutes: 38 });
  });

  it('is empty for a month without trips', () => {
    expect(monthTotals(trips, new Date('2026-09-10T04:00:00Z')).trips).toBe(0);
  });
});
