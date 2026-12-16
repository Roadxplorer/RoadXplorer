# Co-Planning Synchronization Plan

## Goal
Fix three issues in the RoadXplorer co-planning feature:
1. Both screens should show exactly the same content during co-planning
2. ReX chat visibility and typing indicator should work reliably
3. Dates should shift/sync properly for all users

## Affected Files
- `app/reisplanner/page.tsx` - Main component with shared state, `relatieveTijd`, typing indicator, pen model
- `app/reisplanner/components/chatwizard.tsx` - ReX chat wizard with typing animation
- `app/reisplanner/components/deelchat.tsx` - Shared chat component
- `lib/realtime-reisplannen.ts` - Realtime subscription logic
- `app/api/reisplannen/share/[token]/route.ts` - Share API broadcast

## Issue 1: Screens not showing the same content

### Root Cause
The `relatieveTijd` function uses `Date.now()` (client-side), so different users viewing at different times see different relative times (e.g., "5 min geleden" vs "zojuist"). Message timestamps use `new Date().toISOString()` client-side, which is also user-relative.

Additionally, the `mergeRemotePlan` function protects text fields (`TEKST_VELDEN`) but selection fields in `KEUZE_VELDEN` are directly overwritten. The pen model determines who controls changes, but synchronization can be inconsistent.

### Fix
1. **`relatieveTijd` (page.tsx:158-171)**: Replace client-relative `Date.now()` with a consistent approach. Two options:
   - Option A: Always display absolute date/time using `toLocaleDateString`/`toLocaleTimeString` instead of relative format
   - Option B: Accept a `referenceTime` parameter that can be synchronized across users
   
   **Recommended**: Use absolute dates (Option A) since relative time is inherently user-dependent and causes the "dates don't shift" issue.

2. **Message timestamps (page.tsx:689)**: Change from `new Date().toISOString()` to use the server-provided timestamp when available, or use a consistent client reference. The `syncChatBerichten` callback at line 689 sets `at: typeof m.at === 'string' ? m.at : new Date().toISOString()` — should prefer the server message timestamp.

3. **Shared state merge**: Ensure `mergeRemotePlan` properly normalizes and merges all shared fields. The `canoniekStringify` function should be used consistently for comparison.

## Issue 2: ReX chat not always visible / ReX typing

### Root Cause
The typing indicator (`rexTypt`) is managed locally per tab. The server broadcast sends `typt` only from the pen holder (page.tsx:1244-1263 has `!isSharedMode || !sharedToken || shareRole === 'view' return`). The `penHolderTyptServer` check at line 397-398 uses a 10-second freshness window (`Date.now() - new Date(penHouderDeelnemer.lastSeenAt).getTime() < 10000`), which is too aggressive and causes the typing indicator to disappear quickly, especially if the pen holder's tab goes to background or experiences network latency.

Additionally, the typing interval in `chatwizard.tsx` (876-891) uses `setInterval` with 40ms which can be throttled in background tabs, causing the typing animation to stutter or disappear.

### Fix
1. **Typing freshness check (page.tsx:397-398)**: Increase the freshness window from 10s to 30s, and use `lastSeenAt` from the participant presence data more carefully. The check should be:
   ```javascript
   const penHolderTyptServer = Boolean(penHouderDeelnemer?.typt && penHouderDeelnemer?.lastSeenAt && Date.now() - new Date(penHouderDeelnemer.lastSeenAt).getTime() < 30000);
   ```

2. **Typing indicator for viewers**: Allow viewers to see the typing indicator even when not the pen holder. The current code at line 852-853 in `chatwizard.tsx` skips the intro if the pen holder is typing, but the typing display should still be visible.

3. **Typing interval robustness (chatwizard.tsx:876-891)**: Add background tab visibility handling to prevent interval throttling issues. Pause the typing interval when the tab is hidden.

4. **Send typing from any participant**: Modify the presence broadcast to send `typt` from any active participant, not just the pen holder, so all users see when ReX is "thinking".

## Issue 3: Dates don't shift with other users

### Root Cause
The `relatieveTijd` function (page.tsx:158-171) uses `Date.now()` which is the viewer's current time. When User A views the page at 10:00 and User B at 10:05, they see different relative times for the same message/event. This applies to:
- Message timestamps ("5 min geleden" vs "zojuist")
- Participant start times ("✓ Gestart 5 min geleden" vs "zojuist")
- External change notifications ("de planning is automatisch bijgewerkt 5 min geleden")

Additionally, the `at` field on chat messages uses `new Date().toISOString()` client-side, making each user's timestamps different.

### Fix
1. **Replace `relatieveTijd` with absolute date display**: Change all uses to show the actual date/time in `nl-NL` format instead of relative time. This ensures all users see the same date information.

2. **Server-provided timestamps**: Where possible, use timestamps from the server (stored in the database) rather than client-generated `Date.now()`. The realtime broadcast already includes `at` timestamps — use those directly.

3. **Consistent time source**: If relative time is required, use a shared reference time stored in the plan data rather than `Date.now()`.

## Validation
- Test with multiple browser tabs/windows opening the same shared plan
- Verify both screens show identical content after each wizard step
- Confirm typing indicator works across tabs and persists appropriately
- Ensure date/display elements show the same values for all users
- Test with one tab in background to verify typing interval doesn't break