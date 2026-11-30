// Service advisories shown to riders, and the driver's background GPS.
import { describe, expect, it } from 'vitest';
import { visibleAdvisories, advisoryText, ADVISORY_KINDS } from '../src/lib/advisories.js';
import { toPosition, tracksInBackground } from '../src/lib/bgLocation.js';

describe('service advisories', () => {
  const now = 1_800_000_000;
  const list = [
    { id: 1, kind: 'flood', level: 'urgent', msg: 'Flood near the bridge', tl: 'Baha malapit sa tulay', until: now + 3600 },
    { id: 2, kind: 'road', level: 'info', msg: 'Road works on Burgos St.', until: now - 10 }, // already over
    { id: 3, kind: 'fare', level: 'info', msg: 'New fares on Monday', until: now + 86400 },
  ];

  it('shows only running ones the rider has not closed', () => {
    expect(visibleAdvisories(list, [], now).map((a) => a.id)).toEqual([1, 3]);
    expect(visibleAdvisories(list, [1], now).map((a) => a.id)).toEqual([3]);
  });

  it('uses the rider’s language when the admin wrote one, else the main message', () => {
    expect(advisoryText(list[0], 'tl')).toBe('Baha malapit sa tulay');
    expect(advisoryText(list[0], 'ceb')).toBe('Flood near the bridge');
    expect(advisoryText(list[2], 'en')).toBe('New fares on Monday');
  });

  it('knows every kind the database accepts', () => {
    expect(Object.keys(ADVISORY_KINDS).sort()).toEqual(['flood', 'fare', 'no_trips', 'other', 'road', 'traffic', 'weather'].sort());
  });
});

describe('driver GPS in the background', () => {
  it('turns the Android plugin’s location into the browser’s shape', () => {
    const p = toPosition({ latitude: 14.2, longitude: 121.4, accuracy: 8, bearing: 90, speed: 5.5, time: 123, altitude: null, altitudeAccuracy: null, simulated: false });
    expect(p).toEqual({ timestamp: 123, coords: { latitude: 14.2, longitude: 121.4, accuracy: 8, altitude: null, altitudeAccuracy: null, heading: 90, speed: 5.5 } });
  });

  it('is off on the website (browser GPS is used instead)', () => {
    expect(tracksInBackground()).toBe(false);
  });
});
