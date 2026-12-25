# DevSync Security Specification

## Data Invariants
1. **PII Isolation**: `users/{userId}` documents contain user email addresses and are strictly readable and writable only by `userId == request.auth.uid` (no list queries, no cross-user reads).
2. **Project Membership Master Gate**: All subcollections under `projects/{projectId}` (`tasks`, `activities`, `members`) derive access exclusively from the parent project document via `get()`. Revoking membership synchronously revokes subcollection access.
3. **Immutable Ownership & Timestamps**: `ownerId`, `creatorId`, `actorId`, `addedBy`, `projectId`, and `createdAt` can never be altered after document creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
4. **Terminal Project Locking**: Once a project reaches `status == 'completed'`, updates are rejected to preserve historical integrity.
5. **Immutable Activity Log**: `projects/{projectId}/activities/{activityId}` entries are append-only; updates and deletes are strictly forbidden.
6. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
7. **Strict Schema & Bounded Arrays**: Every write validates exact allowed keys (`hasAll` + `hasOnly`), string `.size()` ceilings, enum membership, and bounded arrays (`memberIds.size() <= 20`, `defaultTasks.size() <= 20`).

## The Dirty Dozen Payloads (Red Team Tests)
1. **The ID Hijacker**: Creating a project with `ownerId: "victim_uid"` while signed in as `attacker_uid`.
2. **The Shadow Field**: Updating `users/{uid}` with an injected `isAdmin: true` or `role: "superadmin"` field.
3. **The PII Scraper**: Calling `get` or `list` on `users/{otherUid}` as a signed-in non-owner.
4. **The Orphan Maker**: Creating a task under `projects/nonexistent_id/tasks/t1` where the parent project does not exist.
5. **The Membership Bypass**: Reading `projects/{projectId}/tasks` or `projects/{projectId}/members` when `request.auth.uid` is not in the parent project's `memberIds`.
6. **The Unverified Writer**: Attempting any create/update with `email_verified: false`.
7. **The Timewarp**: Supplying a forged client `createdAt` or `updatedAt` instead of `request.time`.
8. **The Resource Poisoner**: Submitting a 10KB string for `project.name` or an invalid path ID containing spaces/slashes.
9. **The Activity Tamperer**: Attempting to update or delete an existing document in `projects/{projectId}/activities/{activityId}`.
10. **The Terminal Resurrection**: Attempting to update a project whose `existing().status == 'completed'`.
11. **The Template Taint**: Attempting to list, update, or delete another user's `templates/{templateId}` document.
12. **The Value Poisoner**: Updating a task's `status` field with a non-enum value (`status: "hacked"`) or negative `commentsCount: -5`.
