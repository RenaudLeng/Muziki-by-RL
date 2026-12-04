# Security Specification — RL-Miziki (RL-Services Inc)

## 1. Data Invariants
1. Multi-establishment isolation: Every subcollection document under `/bars/{barId}/...` belongs strictly to `barId`, verified via `get(/databases/$(database)/documents/bars/$(barId))` on writes and `resource.data.barId == barId` on list queries.
2. Client writes are confined strictly to `/bars/{barId}/requests/{requestId}`, `/bars/{barId}/barUsers/{uid}`, and `/bars/{barId}/presence/{uid}` where `uid == request.auth.uid`.
3. Clients can never modify `currentTrack`, `configuration`, `suspended`, `queue`, `localLibrary`, `ambientPlaylist`, `history`, `statistics`, or other users' requests.
4. One active request per user per bar: creating a request atomically updates `barUsers/{uid}.activeRequestId` (`getAfter()` check) when `activeRequestId` was previously absent/null and `cooldownUntilMs` is untouched by the client.
5. Terminal state locking: once a `TrackRequest` reaches `completed`, `rejected`, or `cancelled`, its status cannot revert or mutate.
6. PII Isolation: `ownerEmail` is stored solely in `/bars/{barId}/private/owner`, readable only by the verified bar owner or verified RL-Services Inc SuperAdmin.
7. SuperAdmin RBAC: SuperAdmin privileges (`isSuperAdmin()`) require `request.auth.token.email_verified == true` matching the primary RL-Services Inc operator email or an existing `/superadmins/{uid}` record. Bar owners cannot unsuspend a suspended bar (`suspended` field locked to SuperAdmin).
8. Immutable Audit Trail: `/adminLogs/{logId}` entries can only be created by verified SuperAdmins and can never be updated or deleted.

## 2. The "Dirty Dozen+" Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Request**: `{ ..., isAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. **Identity Spoofing on Request**: `{ uid: "other-user-uid", ... }` -> Blocked by `incoming().uid == request.auth.uid`.
3. **Skip Moderation Status**: Client creates request with `status: "queued"` or `"playing"` -> Blocked by `incoming().status == 'pending'`.
4. **Client Modifies Official Queue**: Anonymous client attempts `setDoc` on `/bars/bar1/queue/item1` -> Blocked by `isVerifiedUser() && isBarOwner(barId)`.
5. **Client Hijacks Now Playing**: Client updates `/bars/bar1.currentTrack` -> Blocked by `isVerifiedUser() && existing().ownerUid == request.auth.uid`.
6. **Client Clears Own Cooldown**: Client updates `barUsers/{uid}` with `cooldownUntilMs: 0` -> Blocked by `incoming().cooldownUntilMs == existing().cooldownUntilMs`.
7. **Resource Poisoning via Long ID**: Request ID > 128 chars or invalid regex -> Blocked by `isValidId(requestId)`.
8. **Resource Poisoning via Long Title**: Title > 160 chars -> Blocked by `data.title.size() <= 160`.
9. **Timestamp Forgery**: Client creates request with past/future `createdAt` instead of `request.time` -> Blocked by `incoming().createdAt == request.time`.
10. **Blanket Unscoped List Query**: Non-SuperAdmin lists `/bars` without `ownerUid == request.auth.uid` -> Blocked by `allow list` resource predicates.
11. **PII Leak Attempt**: Signed-in non-owner, non-SuperAdmin reads `/bars/bar1/private/owner` -> Blocked by `isBarOwner(barId) || isSuperAdmin()`.
12. **Terminal State Resurrection**: Updating a `completed` request back to `pending` -> Blocked by terminal state lock.
13. **Bar Owner Unsuspends Own Bar**: Owner updates `/bars/bar1.suspended` to `false` -> Blocked because only `isSuperAdmin()` may mutate `suspended`.
14. **Self-Assigned SuperAdmin**: Regular user writes `/superadmins/{ownUid}` -> Blocked by `isSuperAdmin()`.
