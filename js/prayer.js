import { now } from './clock.js';
import { getJson, loadCities } from './data.js';
import { cleanPlace, state } from './store.js';
import { addDays, iso, minutesOf } from './time.js';

export const TIMES = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PREFIX = 'quran-times:';
const KZ_OFFSET = 300;
const KZ_ZONES = ['Almaty', 'Astana', 'Qyzylorda', 'Qostanay', 'Aqtau', 'Aqtobe', 'Atyrau', 'Oral'].map((z) => `Asia/${z}`);
const memory = new Map();

function offsetMinutes(zone, moment) {
  if (zone === 'KZ') return KZ_OFFSET;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(moment).map((p) => [p.type, +p.value]));
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((local - Math.floor(moment / 1000) * 1000) / 60000);
}

export function nowAt(place) {
  const moment = now();
  const zone = place ? place.tz : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const local = new Date(moment + offsetMinutes(zone, moment) * 60000);
  return {
    date: iso(local),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    seconds: local.getUTCHours() * 3600 + local.getUTCMinutes() * 60 + local.getUTCSeconds(),
  };
}

export const today = () => nowAt(state.place).date;

export function toUtc(date, time, place) {
  const local = Date.parse(`${date}T${time}:00Z`);
  const first = local - offsetMinutes(place.tz, local) * 60000;
  return new Date(local - offsetMinutes(place.tz, first) * 60000);
}

const placeId = (place) => (place.kind === 'kz' ? `${place.lat},${place.lng}` : `${place.lat},${place.lng},${state.asr}`);

function pack(rows) {
  const days = {};
  for (const [date, values] of rows) {
    const times = values.map((v) => /^([01]\d|2[0-3]):[0-5]\d/.exec(v || '')?.[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || times.some((t) => !t)) throw new Error('times');
    days[date.slice(5)] = times.join(' ');
  }
  if (Object.keys(days).length < 365) throw new Error('days');
  return days;
}

async function fetchKazakhstan(place, year) {
  const { result } = await getJson(`https://api.muftyat.kz/prayer-times/${year}/${place.lat}/${place.lng}`);
  return pack(result.map((d) => [d.Date, TIMES.map((k) => d[k])]));
}

async function fetchWorld(place, year) {
  const query = new URLSearchParams({ latitude: place.lat, longitude: place.lng, school: state.asr, timezonestring: place.tz });
  const { data } = await getJson(`https://api.aladhan.com/v1/calendar/${year}?${query}`, 30000);
  return pack(Object.values(data).flat().map((d) => [
    d.date.gregorian.date.split('-').reverse().join('-'),
    TIMES.map((k) => d.timings[k[0].toUpperCase() + k.slice(1)]),
  ]));
}

function readCache(id, year) {
  try {
    return JSON.parse(localStorage.getItem(`${PREFIX}${id}:${year}`));
  } catch {
    return null;
  }
}

function writeCache(id, year, days) {
  const keep = `${PREFIX}${id}:`;
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIX) && !k.startsWith(keep)).forEach((k) => localStorage.removeItem(k));
  try {
    localStorage.setItem(keep + year, JSON.stringify(days));
  } catch {
    return;
  }
}

function lastKnown(id, year) {
  for (let i = 1; i <= 5; i++) {
    const days = readCache(id, year - i);
    if (days) return { days, approx: true };
  }
  return null;
}

async function loadYear(place, year) {
  const id = placeId(place);
  const cached = readCache(id, year);
  if (cached) return { days: cached, approx: false };
  try {
    const days = await (place.kind === 'kz' ? fetchKazakhstan : fetchWorld)(place, year);
    writeCache(id, year, days);
    return { days, approx: false };
  } catch (error) {
    const known = lastKnown(id, year);
    if (known) return known;
    throw error;
  }
}

function yearTimes(place, year) {
  const key = `${placeId(place)}:${year}`;
  if (!memory.has(key)) {
    const request = loadYear(place, year);
    memory.set(key, request);
    request.then((r) => r.approx && memory.delete(key), () => memory.delete(key));
  }
  return memory.get(key);
}

export async function dayTimes(place, date) {
  const { days, approx } = await yearTimes(place, +date.slice(0, 4));
  const row = (days[date.slice(5)] || days['02-28']).split(' ');
  return { approx, ...Object.fromEntries(TIMES.map((k, i) => [k, row[i]])) };
}

export async function nextPrayer(place) {
  const now = nowAt(place);
  const times = await dayTimes(place, now.date);
  const upcoming = TIMES.find((k) => {
    const value = minutesOf(times[k]);
    const late = k === 'isha' && value < minutesOf(times.maghrib);
    return k !== 'sunrise' && (late || value > now.minutes);
  });
  if (upcoming) {
    const late = minutesOf(times[upcoming]) <= now.minutes ? 86400 : 0;
    return { key: upcoming, time: times[upcoming], times, now, left: minutesOf(times[upcoming]) * 60 + late - now.seconds };
  }
  const tomorrow = await dayTimes(place, addDays(now.date, 1));
  return { key: 'fajr', time: tomorrow.fajr, times, now, left: 86400 - now.seconds + minutesOf(tomorrow.fajr) * 60 };
}

export function prayerProgress({ key, times, now, left }) {
  const order = TIMES.filter((k) => k !== 'sunrise');
  const start = minutesOf(times[order.at(order.indexOf(key) - 1)]) * 60;
  const passed = (now.seconds - start + 86400) % 86400;
  return passed / (passed + left);
}

export function distance(a, b) {
  const rad = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

export const kzPlace = ([name, area, lat, lng]) => cleanPlace({ kind: 'kz', name: name.replace(/ қаласы$/, ''), area, lat, lng });

export async function locate(fallbackName) {
  const { coords } = await new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15000, maximumAge: 600000 }));
  const here = { lat: coords.latitude, lng: coords.longitude };
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (KZ_ZONES.includes(zone)) {
    let best = null;
    let bestDistance = Infinity;
    for (const city of await loadCities()) {
      const d = distance(here, { lat: +city[2], lng: +city[3] });
      if (d < bestDistance) [best, bestDistance] = [city, d];
    }
    if (bestDistance < 150) return kzPlace(best);
  }
  return cleanPlace({ kind: 'world', name: fallbackName, area: zone, lat: here.lat.toFixed(2), lng: here.lng.toFixed(2), tz: zone });
}

export async function searchWorld(query) {
  const params = new URLSearchParams({ name: query, count: 10, language: 'ru' });
  const { results = [] } = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  return results
    .filter((r) => r.country_code !== 'KZ')
    .map((r) => cleanPlace({ kind: 'world', name: r.name, area: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude.toFixed(4), lng: r.longitude.toFixed(4), tz: r.timezone }))
    .filter(Boolean);
}
