// The member session: the 30-day proof (a cookie the server sets) that 検針 and the task attachments ask for, apart from
// the app's own login. Since 2026-12-06 the server makes it again from the app login (api/line-login.js action renew),
// so these screens stay usable as long as the app is logged in, like the calendar and the tasks.

// Asks the server to make the session again for the logged-in member. auth: the Firebase Auth instance.
// Resolves true when it was made; false when it could not be (never throws).
export async function renewMemberSession(auth, uid, fetcher = fetch) {
  try {
    if (!auth?.currentUser || !uid) return false;
    const token = await auth.currentUser.getIdToken();
    const response = await fetcher('/api/line-login', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'renew', appUid: uid }) });
    return !!response.ok;
  } catch { return false; }
}

// fetch for the APIs that need the session: on 401 (no session, or it ran out — the server rejects before it does
// anything) the session is made again and the same request is sent once more. When it cannot be made, the 401 is
// returned as it is and the screen asks for the Google sign-in as before. Requests that fail together share one renewal.
export function memberFetcher(renew, fetcher = fetch) {
  let pending = null;
  return async (url, options) => {
    const response = await fetcher(url, options);
    if (response.status !== 401) return response;
    pending ||= Promise.resolve().then(renew).catch(() => false).finally(() => { pending = null; });
    return (await pending) ? fetcher(url, options) : response;
  };
}

// When the app opens: makes the session again ahead of time, once in `every` (7 days) per member on this device, so that
// links the browser opens by itself (an attachment in a new tab) also find a session. Resolves true when it renewed.
const KEY = 'teamshift-member-session-';
export async function keepMemberSession({ uid, renew, storage, now = Date.now, every = 7 * 86400000 }) {
  if (!uid) return false;
  let last = 0;
  try { last = Number(storage?.getItem(KEY + uid)) || 0; } catch { /* No storage on this device: renew every time. */ }
  if (last && last <= now() && now() - last < every) return false;
  if (!(await renew())) return false;
  try { storage?.setItem(KEY + uid, String(now())); } catch { /* Not remembered: the next opening renews again. */ }
  return true;
}
