import { useEffect } from 'react';
import { getAuth } from 'firebase/auth';
import { memberFetcher, renewMemberSession, keepMemberSession } from './memberSession.mjs';

// The member session (memberSession.mjs) bound to this app's login.
const renew = async () => { try { const auth = getAuth(); return await renewMemberSession(auth, auth.currentUser?.uid); } catch { return false; } };

// fetch for /api/meter-readings and /api/task-files: renews the session by itself when it ran out.
export const memberFetch = memberFetcher(renew);

// Call with the logged-in member's id ('' while logged out, or for a 閲覧専用 member, who gets no session).
export function useMemberSession(uid) {
  useEffect(() => {
    if (!uid) return;
    let storage; try { storage = window.localStorage; } catch { /* Storage blocked. */ }
    void keepMemberSession({ uid, renew, storage });
  }, [uid]);
}
