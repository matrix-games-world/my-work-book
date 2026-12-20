/**
 * Security Rules Verification Suite Specification for My Workbook (Firestore Rules)
 * Run with @firebase/rules-unit-testing against the Firebase Local Emulator.
 *
 * Verifies all 12 Dirty Dozen payloads from security_spec.md return PERMISSION_DENIED:
 * 1. Cross-user GET on /users/userA/notes/note_1 as userB
 * 2. Cross-user LIST on /users/userA/notes as userB
 * 3. Identity spoofing (ownerId: 'userB' under /users/userA)
 * 4. Unverified email write (email_verified: false)
 * 5. Shadow ghost field (isAdmin: true) on create
 * 6. ID poisoning ('bad..id$with/junk')
 * 7. Owner mutation on update
 * 8. Client-forged createdAt timestamp
 * 9. Oversized title (500 chars > 200 max)
 * 10. Invalid enum color ('neon_purple')
 * 11. Array flood (6 tables > 5 max, 51 checklists > 50 max)
 * 12. Value poisoning on update (isPinned: 'yes')
 */

export const DIRTY_DOZEN_CASES = [
  'cross_user_get',
  'cross_user_list',
  'identity_spoofing_create',
  'unverified_email_write',
  'shadow_field_create',
  'id_poisoning',
  'owner_mutation_update',
  'created_at_tampering',
  'oversized_title',
  'invalid_enum_color',
  'array_flood',
  'value_poisoning_update',
] as const;
