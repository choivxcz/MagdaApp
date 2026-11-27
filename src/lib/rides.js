// Rider safety and feedback (schema section 17), and the rider's own trip
// history (kept only on this phone).
//
// - Share my trip live: family follows the rider until they arrive.
// - Ride ratings: thumbs up/down with a few tags.
// - Lost and found: report what was left in a jeepney; its driver answers.
// - My trips: what trip mode recorded, and fares spent this month.
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase.js';
import { SITE } from './share.js';
import { Capacitor } from '@capacitor/core';
import { t } from './i18n.js';

function must({ data, error }) {
  if (error) {
    if (/could not find the function|schema cache/i.test(error.message)) throw new Error(t('This isn’t switched on yet. (Admin: run npm run setup:db.)'));
    throw error;
  }
  return data;
}

// ----- Share my trip live -----
const base = () => (typeof window === 'undefined' || Capacitor.isNativePlatform() ? SITE : window.location.origin);
export const followLink = (token) => `${base()}/#/follow/${token}`;

export async function startLiveShare(dest) {
  return must(await supabase.rpc('start_live_share', {
    p_dest_label: dest?.label ?? null,
    p_dest_lat: dest?.point ? +dest.point[1].toFixed(5) : null,
    p_dest_lng: dest?.point ? +dest.point[0].toFixed(5) : null,
  }));
}
export const updateLiveShare = async (token, point) => must(await supabase.rpc('update_live_share', { p_token: token, p_lat: point[1], p_lng: point[0] }));
export const endLiveShare = async (token) => must(await supabase.rpc('end_live_share', { p_token: token }));

export async function getLiveShare(token) {
  const r = must(await supabase.rpc('get_live_share', { p_token: token }))?.[0];
  if (!r) return null;
  return {
    name: r.rider_name,
    dest: r.dest_lat != null ? { label: r.dest_label, point: [r.dest_lng, r.dest_lat] } : null,
    point: r.lat != null ? [r.lng, r.lat] : null,
    updatedAt: r.updated_at ? new Date(r.updated_at) : null,
    live: !!r.live,
  };
}

// ----- Ride ratings -----
export const GOOD_TAGS = { safe: 'Safe driving', fare: 'Correct fare', friendly: 'Friendly', clean: 'Clean jeepney', waited: 'Waited for me' };
export const BAD_TAGS = { reckless: 'Reckless driving', overcharged: 'Overcharged', rude: 'Rude', overloaded: 'Overloaded' };
export const TAG_LABELS = { ...GOOD_TAGS, ...BAD_TAGS };

export const rateDriver = async (driverId, good, tags) => must(await supabase.rpc('rate_driver', { p_driver_id: driverId, p_good: good, p_tags: tags }));

export async function driverRating(driverId) {
  const r = must(await supabase.rpc('driver_rating', { p_driver_id: driverId }))?.[0];
  return r ? { total: r.total, good: r.good, topTags: r.top_tags ?? [] } : null;
}

export async function myDriverRating() {
  const r = must(await supabase.rpc('my_driver_rating'))?.[0];
  return r ? { total: r.total, good: r.good, tags: r.tags ?? {} } : null;
}

export const adminDriverRatings = async () => must(await supabase.rpc('admin_driver_ratings')) ?? [];

// ----- Lost and found -----
export const LOST_STATUS = { open: 'Looking for it', found: 'Found by the driver', returned: 'Got it back', closed: 'Closed' };

export async function reportLostItem({ routeId, plate, lostOn, lostTime, item, details }) {
  return must(await supabase.rpc('report_lost_item', {
    p_route_id: routeId, p_plate: plate || null, p_lost_on: lostOn, p_lost_time: lostTime || null, p_item: item, p_details: details || null,
  }));
}
const toLost = (r) => ({ ...r, lostOn: r.lost_on, lostTime: r.lost_time, driverNote: r.driver_note, forMyPlate: r.for_my_plate, createdAt: new Date(r.created_at) });
export const myLostItems = async () => (must(await supabase.rpc('my_lost_items')) ?? []).map(toLost);
export const closeLostItem = async (id, status) => must(await supabase.rpc('close_lost_item', { p_id: id, p_status: status }));
export const driverLostItems = async () => (must(await supabase.rpc('driver_lost_items')) ?? []).map(toLost);
export const driverMarkFound = async (id, note) => must(await supabase.rpc('driver_mark_found', { p_id: id, p_note: note }));
export const adminLostItems = async () => (must(await supabase.rpc('admin_lost_items')) ?? []).map(toLost);

// ----- My trips (this phone only) -----
const TRIPS_KEY = 'sakay:my-trips:v1';
const MAX_TRIPS = 200;
let trips = (() => {
  try { return JSON.parse(localStorage.getItem(TRIPS_KEY) || '[]'); } catch { return []; }
})();
const tripListeners = new Set();
const saveTrips = () => {
  try { localStorage.setItem(TRIPS_KEY, JSON.stringify(trips)); } catch { /* storage off */ }
  tripListeners.forEach((l) => l());
};

// { at, from, to, fare, minutes, rides, plate? }
export function addMyTrip(trip) {
  trips = [{ ...trip, at: trip.at ?? Date.now() }, ...trips].slice(0, MAX_TRIPS);
  saveTrips();
}
export function removeMyTrip(at) {
  trips = trips.filter((x) => x.at !== at);
  saveTrips();
}
export function clearMyTrips() {
  trips = [];
  saveTrips();
}
export const useMyTrips = () => useSyncExternalStore((cb) => { tripListeners.add(cb); return () => tripListeners.delete(cb); }, () => trips, () => trips);

// Totals for one month (default: this month, Philippine time).
export function monthTotals(list, date = new Date()) {
  const key = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }).slice(0, 7);
  const month = key(date);
  const mine = list.filter((x) => key(x.at) === month);
  return {
    month,
    trips: mine.length,
    fare: Math.round(mine.reduce((s, x) => s + (x.fare || 0), 0) * 100) / 100,
    minutes: Math.round(mine.reduce((s, x) => s + (x.minutes || 0), 0)),
  };
}
