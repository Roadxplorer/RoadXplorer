# Plan: Fix ReX Chat Visibility in Co-Planning (Samen Plannen)

## Problem
During co-planning ("samen plannen"), not all users get to see the ReX ChatWizard UI. Participants who haven't pressed "start" and where the server gate (`_session.startedAt`) hasn't opened see the "Samen beginnen" lobby instead of the ReX chat — even when a shared plan with content (bestemming, dagplanning) already exists. The seeded welcome message is present in `berichten` state, but the ChatWizard UI itself is hidden by the start-gate condition.

## Root Cause
In `app/reisplanner/page.tsx:2251`, the ChatWizard render condition is:
```jsx
{(mijnGestart || sharedGestart) && !isDashboardView ? (<ChatWizard .../>) : ...}
```

- `mijnGestart`: user has pressed start (optimistically set + synced from server)
- `sharedGestart`: mirrors `_session.startedAt` — server gate opens when ≥2 participants started OR someone pressed "beginNu"

Participants without start access + gate not opened → lobby, despite having a fully-generated shared plan with content.

## Fix
Modify the ChatWizard render condition in shared mode to also show when there's existing shared plan data (bestemming or dagplanning), allowing users to immediately continue planning via ReX chat without needing the start gate first.

**Change at `page.tsx:2251`**:
- Old: `{(mijnGestart || sharedGestart) && !isDashboardView ?`
- New: `{((mijnGestart || sharedGestart) || (Array.isArray(profiel.dagPlanningsLijst) && profiel.dagPlanningsLijst.length > 0) || typeof profiel.bestemming === 'string' && profiel.bestemming.trim()) && !isDashboardView ?`

This shows the ChatWizard when:
1. User pressed start (`mijnGestart`), OR
2. Server gate opened (`sharedGestart`), OR
3. There's existing plan data (days or bestemming) — users can immediately continue planning

The lobby ("Samen beginnen") still appears as fallback when none of these conditions are met AND `isDashboardView` is false.

## Affected Components
- `app/reisplanner/page.tsx:2251` — ChatWizard render condition in shared mode

## Validation
- After change: users with a shared plan that already has bestemming/dagen set can immediately see and use the ReX chat for co-planning
- Users without any plan data still see the lobby and are prompted to start/press start
- Dashboard view (`isDashboardView = true`) still shows ReisDashboard as before
- The gate tracking (`sharedGestart`, `mijnGestart`) continues to work for step-following and presence sync

## Edge Cases
- **Solo sharing**: If a user shares a plan without co-planning intention, the new condition still allows them to see the chat if plan data exists — this is acceptable as the plan is already generated.
- **Viewers (`shareRole === 'view'`)**: The follow-effect may still pull them to dashboard step if pen holder is there, but they can now also access chat via the header toggle (logged-in users) or the condition itself.
- **Late joiners**: Users joining after the plan was generated but before any start will now see the chat with existing context instead of the lobby.