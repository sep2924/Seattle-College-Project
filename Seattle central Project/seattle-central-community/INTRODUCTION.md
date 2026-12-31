# Student Introduction Board — Implementation & Production Handoff

## 1. Feature overview and completed frontend functionality

The Introduction Board is implemented in local demo mode. It includes responsive
sticky-note previews, a customization form with five note designs and live preview,
a nickname generator, and an expanded introduction modal. Signed-in demo users can
publish, edit, and delete their own note. New notes appear first. Edits preserve
the note ID, original publication date, and board position.

The expanded view shows “Pinned on” and, after a successful edit that changes
the note, “Last updated.” Both use `Mon DD, YYYY`. Cancelled, failed, and unchanged
edits preserve both dates. The app stores only the latest edit timestamp.

## 2. Confirmed production requirements

- **Guest access.** Guests can browse previews showing nickname, major, interests,
  design, and decoration. Selecting a note opens the existing sign-in prompt.
  Opening expanded introductions and publishing require sign-in.
- **Ownership.** Each account may have one active introduction. Owners can edit
  or delete their note. Deleting it releases its nickname claim and allows reposting.
- **Board rotation.** The board holds at most 54 active introductions, newest first.
  At capacity, a successful publication removes the oldest note from the active
  board, releases its nickname claim, and lets its owner publish again. Editing
  leaves publication order unchanged. Failed submissions leave the board intact.
  Whether inactive records are permanently deleted or privately retained is a
  backend decision.
- **Capacity tooltip.** The creation form already displays “The board displays the
  54 most recent introductions. Older notes rotate out as new ones are posted.”
  The tooltip is informational. Rotation and capacity enforcement are pending
  Supabase integration.

## 3. Local demo implementation

The dedicated localStorage key `scc-demo-introductions-v1` contains a JSON array
of user-created notes in publication order, oldest first. Each entry has `id`,
`accountId`, and `card`. The card contains nickname, major, interests, paper
design, decoration (empty string for none), and an object with `status`, `about`,
`createdAt`, and optional `updatedAt`. Timestamps are ISO strings. The 18 fictional
fixtures in `introductionPlaceholders` are rendered separately and never serialized.

Notes survive sign-out, refresh, and reopening on the same browser origin.
Multiple demo accounts share the board. The UI applies a change only after storage
accepts it. Malformed or unreadable storage leaves the sample board usable and
preserves existing bytes. A detected change from another tab requires a reload
before saving. Storage has no cross-device sync or transactional cross-tab locking.
Clearing this site's browser data removes its published demo notes.

## 4. Supabase integration checklist

- [ ] Expose guest-safe previews separately from authenticated details. Enforce
  detail access on the server. Derive ownership from the authenticated account
  and enforce it for edits and deletes with database access policies.
- [ ] Add a database uniqueness constraint for one active note per account,
  independent of nickname. Use the 100 approved names in `nicknameCategories`
  as the canonical pool. Trim surrounding whitespace and compare case-insensitively
  for typed and generated names while preserving display capitalization. Allow
  duplicates for custom names outside the pool.
- [ ] Enforce approved-pool uniqueness with a server-derived normalized key
  that applies only to active notes with an approved name. Exclude the current
  note during edit checks. Release claims in the same transaction as rename,
  deletion, or deactivation. Revalidate account and nickname claims on reactivation.
- [ ] Serialize publications so the 54-note capacity, insertion, oldest-note
  rotation, and claim release happen atomically. A failed write must roll back
  the entire operation. Provide distinct account and nickname conflict responses.
  Preserve the draft, refresh nickname availability, and offer a retry.
  Suggestions do not reserve names or automatically submit drafts.
- [ ] Store immutable server-generated `createdAt` and nullable `updatedAt`.
  Set `updatedAt` only when an edit successfully changes saved content or design.
- [ ] Enforce existing form validation rules server-side, including required
  fields, character limits, word count, interest limits, and approved design and
  decoration options.
- [ ] Enable production Introduction Board navigation and routing only after
  Supabase integration and production testing are complete.

## 5. Reporting, moderation, and privacy

Report is a disabled frontend placeholder. Integrate introduction reports into
the existing reporting structure and enforce report authorization server-side.
Enoch will review reports manually. A separate moderation dashboard is unnecessary
at this stage.

Keep introductions separate from anonymous forum activity. Omit account IDs from
public introduction responses and apply database access policies to ownership and
moderation operations. Browser-stored ownership and nickname claims are demo data.

## 6. Testing and known limitations

Local Chromium automation with fictional data covered desktop, tablet, phone, and
short landscape layouts, keyboard interactions, guest gating, all 30 design and
decoration combinations, nickname generation and conflicts, owner-only editing and
deletion, timestamp behavior, reload and tab reopening, and storage failures.
Manual feedback informed visual refinements during development. A full manual
test matrix, physical-device testing, and cross-browser testing remain unverified.

Outstanding Supabase tests cover guest preview versus detail access, direct write
authorization, duplicate and concurrent submissions, capacity-boundary rotation
and rollback, claim release and reactivation, server timestamps, and report
submission and review.

## 7. Production launch checklist

- [ ] Complete the Supabase integration and verify the outstanding tests.
- [ ] Confirm report review and how inactive records will be handled.
- [ ] Start with an empty production board. Keep fictional demo fixtures out of
  production imports, seeds, and fallback data.
- [ ] Aim for five genuine, voluntary introductions from Mai and friends.
