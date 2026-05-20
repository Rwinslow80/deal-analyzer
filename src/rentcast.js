const API_KEY = 'c003d0f704334b19a2bc6504d138af31';
const BASE = 'https://api.rentcast.io/v1';

const headers = { 'X-Api-Key': API_KEY, 'accept': 'application/json' };

export async function fetchProperty(street, city, state) {
  const addr = encodeURIComponent(`${street}, ${city}, ${state}`);
  const res = await fetch(`${BASE}/properties?address=${addr}&limit=1`, { headers });
  if (!res.ok) throw new Error(`Property lookup failed: ${res.status}`);
  const json = await res.json();
  return Array.isArray(json) ? json[0] : json;
}

export async function fetchValueAndComps(street, city, state, bedrooms, bathrooms, sqft) {
  const addr = encodeURIComponent(`${street}, ${city}, ${state}`);
  let url = `${BASE}/avm/value?address=${addr}&compCount=15`;
  if (bedrooms) url += `&bedrooms=${bedrooms}`;
  if (bathrooms) url += `&bathrooms=${bathrooms}`;
  if (sqft) url += `&squareFootage=${sqft}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Value estimate failed: ${res.status}`);
  return res.json();
}

export async function fetchRentEstimate(street, city, state, bedrooms, bathrooms, sqft) {
  const addr = encodeURIComponent(`${street}, ${city}, ${state}`);
  let url = `${BASE}/avm/rent/long-term?address=${addr}&compCount=5`;
  if (bedrooms) url += `&bedrooms=${bedrooms}`;
  if (bathrooms) url += `&bathrooms=${bathrooms}`;
  if (sqft) url += `&squareFootage=${sqft}`;
  const res = await fetch(url, { headers });
  if (!res.ok) return null;
  return res.json();
}

export function filterComps(comps, daysBack = 180, maxMiles = 0.5) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysBack);
  return comps.filter(c => {
    const dateStr = c.removedDate || c.lastSeenDate;
    const inWindow = dateStr ? new Date(dateStr) >= cutoff : true;
    const inRange = c.distance ? c.distance <= maxMiles : true;
    return inWindow && inRange;
  });
}
