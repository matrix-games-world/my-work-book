# Security Specification (`My Workbook`)

## Data Invariants
1. **Strict Ownership Isolation**: Every note in `/users/{userId}/notes/{noteId}` and preference doc in `/users/{userId}/preferences/{prefId}` can only be read, listed, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId` AND whose document `ownerId == request.auth.uid`.
2. **Zero PII Storage**: No email, phone number, or physical address is stored in Firestore documents.
3. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Strict Payload Boundaries**: All string fields enforce `maxLength` matching `firebase-blueprint.json`, enum fields enforce strict allowlists, `tables` is bounded to `<= 5` items (each `rows` bounded to `<= 30`), and `checklists` is bounded to `<= 50` items.
5. **No Shadow Fields**: `create` enforces `hasAll` + `hasOnly`; `update` enforces action-scoped `affectedKeys().hasOnly(...)` combined with `isValidNote` / `isValidPreferences`.
6. **Path ID Hardening**: `userId`, `noteId`, and `prefId` match `^[a-zA-Z0-9_\-]+$` and length `<= 128` on single-document operations.

## Dirty Dozen Attack Payloads (All Must Be Denied)
1. **Cross-User Read**: User B reads `/users/userA/notes/note_1` -> `PERMISSION_DENIED`.
2. **Unscoped List**: User B lists `/users/userA/notes` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A creates `/users/userA/notes/note_2` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: User A with `email_verified: false` attempts write -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field**: User A includes `isAdmin: true` on note create -> `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes to `/users/userA/notes/bad..id$with/junk` -> `PERMISSION_DENIED`.
7. **Owner Mutation on Update**: User A updates `ownerId` to `"userB"` -> `PERMISSION_DENIED`.
8. **CreatedAt Tampering**: User A creates or updates `createdAt` with a forged client timestamp -> `PERMISSION_DENIED`.
9. **Oversized Title / Content**: User A writes a 500-char `title` (limit 200) -> `PERMISSION_DENIED`.
10. **Invalid Enum Color/Font**: User A writes `color: "neon_purple"` -> `PERMISSION_DENIED`.
11. **Array Flood**: User A writes `tables` with 6 elements (limit 5) or `checklists` with 51 elements -> `PERMISSION_DENIED`.
12. **Value Poisoning on Update**: User A updates `isPinned: "yes"` (wrong type) -> `PERMISSION_DENIED`.
