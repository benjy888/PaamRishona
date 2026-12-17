// זמני שבת בקירוב, מחושבים מהשמש. לא מחליף לוח זמנים: משמש רק כדי לא להציע דברים בזמן לא מתאים.
export const PLACES = {
  north: { name: 'צפון', lat: 32.95, lng: 35.4, before: 20 },
  haifa: { name: 'חיפה', lat: 32.8, lng: 35.0, before: 30 },
  center: { name: 'מרכז', lat: 32.08, lng: 34.8, before: 20 },
  jerusalem: { name: 'ירושלים', lat: 31.78, lng: 35.2, before: 40 },
  south: { name: 'דרום', lat: 31.25, lng: 34.8, before: 20 },
};

const rad = Math.PI / 180;

// הרגע שבו השמש יורדת לזווית נתונה, בנוסחת NOAA
function sunDown(y, m, d, lat, lng, zenith) {
  const day = Math.round((Date.UTC(y, m, d) - Date.UTC(y, 0, 0)) / 864e5);
  const g = (2 * Math.PI / 365) * (day - 1 + 0.25);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(zenith * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  return new Date(Date.UTC(y, m, d) + (720 - 4 * (lng - ha) - eq) * 6e4);
}

// השבת הקרובה (או הנוכחית) ביחס לתאריך
export function shabbatFor(date, placeKey = 'north') {
  const p = PLACES[placeKey] || PLACES.north;
  const fri = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  fri.setDate(fri.getDate() + (date.getDay() === 6 ? -1 : 5 - date.getDay()));
  const sat = new Date(fri); sat.setDate(sat.getDate() + 1);
  const start = new Date(sunDown(fri.getFullYear(), fri.getMonth(), fri.getDate(), p.lat, p.lng, 90.833) - p.before * 6e4);
  const end = sunDown(sat.getFullYear(), sat.getMonth(), sat.getDate(), p.lat, p.lng, 98.5);
  return { start, end };
}

export function inShabbat(date, placeKey) {
  const { start, end } = shabbatFor(date, placeKey);
  return date >= start && date <= end;
}
