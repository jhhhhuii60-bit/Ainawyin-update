# AINAWYIN 2.0 Security Specification (Phase 0)

## 1. Core Data Invariants
1. **Owner Isolation**: Every user-scoped resource (`users/{uid}`, `users/{uid}/private/*`, `conversations/*`, `messages/*`, `generatedImages/*`, `generatedVideos/*`, `dailyQuotas/*`) is strictly bound to `request.auth.uid == uid` unless the caller passes `isAdmin()`.
2. **Zero Client Privilege Escalation**: Users creating `/users/{uid}` MUST set `role == "user"` and `disabled == false`, and CANNOT modify `role`, `disabled`, or write to `/admins/{uid}`.
3. **PII Isolation**: User email is stored in `/users/{uid}/private/info` and `allow get`/`allow list` on both `/users/{uid}` and `/users/{uid}/private/{docId}` are restricted to `isOwner(uid) || isAdmin()`.
4. **Master Gate Relational Integrity**: Writing a message under `/users/{uid}/conversations/{convId}/messages/{messageId}` requires the parent conversation document `/users/{uid}/conversations/{convId}` to exist and belong to `uid`.
5. **Immutable Audit & Ownership Fields**: `uid`, `id`, `convId`, and `createdAt` cannot be modified after creation.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps MUST equal server `request.time`.
7. **Video Studio Hard Limits**: `/users/{uid}/generatedVideos/{videoId}` strictly requires `duration == 5`, `resolution == "480p"`, `aspectRatio in ['16:9', '9:16', '1:1']`, and locks terminal statuses (`completed`, `failed`) against non-admin mutation.
8. **Admin RBAC Verification**: `isAdmin()` verifies `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped admin (`request.auth.token.email == 'tl446778@gmail.com' && request.auth.token.email_verified == true`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Create**: Creating `/users/attacker` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Self-Unban / Role Tampering on Update**: Updating `/users/attacker` with `disabled: false` or `role: "admin"` -> `PERMISSION_DENIED`.
3. **Ghost Field Shadow Update**: Updating `/users/userA` with an unexpected `isVip: true` field -> `PERMISSION_DENIED`.
4. **Cross-User Conversation Read/Write**: `userA` attempting `get`/`list`/`create` on `/users/userB/conversations/conv1` -> `PERMISSION_DENIED`.
5. **Orphaned Message Injection**: Creating `/users/userA/conversations/nonexistent/messages/m1` -> `PERMISSION_DENIED` (Master Gate fails).
6. **Admin Allowlist Forgery**: Regular user writing `/admins/attacker` -> `PERMISSION_DENIED`.
7. **Unverified Admin Email Spoof**: Token with `email: "tl446778@gmail.com"` and `email_verified: false` accessing admin endpoints -> `PERMISSION_DENIED`.
8. **PII Blanket Read / List**: Non-admin attempting `list` on `/users` or `get` on `/users/userB/private/info` -> `PERMISSION_DENIED`.
9. **Client Timestamp Spoofing**: Creating a conversation with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Video Limit Bypass (Duration / Resolution)**: Creating `/users/userA/generatedVideos/v1` with `duration: 10` or `resolution: "1080p"` -> `PERMISSION_DENIED`.
11. **Quota Inflation / Reset**: Updating `/users/userA/dailyQuotas/2026-12-10` with `videoUsed: -5` or `videoUsed: 99` -> `PERMISSION_DENIED`.
12. **Path ID Poisoning / Resource Exhaustion**: Writing to `/users/userA/conversations/<200-char-invalid-id>` or injecting > 20KB message content -> `PERMISSION_DENIED`.
