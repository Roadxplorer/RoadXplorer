# Live Co-Planning Plan

## Goal
Make "samen plannen" (co-planning) live so that when one person updates a shared trip, all collaborators see the update instantly.

## Affected Components
- `supabase/migrations/20261211_reisplannen_share_token_secure.sql` - extend share mechanism
- `lib/reisplannen.ts` - add realtime-aware save/update functions
- `app/reisplanner/components/` - realtime subscription UI
- `app/reisplanner/page.tsx` - share dialog with collaborator list

## Design Decisions

### 1. Share Mechanism Extension
- Keep existing `share_token_hash` + `share_expires_at` columns
- Add `share_role` column (enum: `view`, `edit`) to distinguish viewer vs editor access
- Existing `share_token` is being replaced by the hash-based system

### 2. Supabase Realtime Configuration
- Enable realtime on `public.reisplannen` for shared plans (where `user_id` is null or matches sharing)
- All connected clients receive `INSERT`, `UPDATE`, `DELETE` notifications
- Realtime channel scoped to the specific `share_token_hash`

### 3. RLS Policy Updates
- Existing policies: users manage only their own plans (`auth.uid() = user_id`)
- Add new policy: collaborators can access plans via `share_token_hash`
- Policy: `allow select where user_id = auth.uid() or share_token_hash is not null`
- Policy: `allow update where user_id = auth.uid() or (share_token_hash is not null and share_role = 'edit')`

### 4. Data Flow
- User creates/share plan → generates `share_token_hash` → enables realtime on that channel
- Collaborator joins via share link → subscribes to realtime channel → receives updates instantly
- Changes flow through Supabase → realtime broadcast → all subscribers see updates

### 5. Open Questions / Risks
- **Concurrent edits**: Need conflict resolution or edit locking for simultaneous modifications
- **Channel scoping**: Real-time channels should be scoped to prevent cross-talk between different shared plans
- **Token security**: Share tokens must be unguessable (UUID-based hash)
- **Session management**: Need to track which channel each user is subscribed to

## Validation Plan
1. Create a shared plan and generate share link
2. Open the plan in two browser sessions (different users)
3. Make a change in one session → verify the other session updates instantly
4. Test token expiration and access revocation
5. Test concurrent edit scenarios

## Implementation Tasks
1. **Database migration**: Add `share_role` column, update existing share mechanism
2. **Supabase realtime setup**: Configure channel per `share_token_hash`
3. **RLS policies**: Add collaborator access policies
4. **`lib/reisplannen.ts`**: Update save function to handle share tokens and realtime
5. **Front-end**: Share dialog, realtime subscriber UI, collaborator list
6. **Edit conflict handling**: Basic locking or last-write-wins strategy