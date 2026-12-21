# Security Specification — FLL New Year's Nerd-a-Thon Tracker

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection)**: Every document in `/users/{userId}` and its subcollections (`students`, `activities`, `pledges`) contains private family/student PII and is accessible ONLY to the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **No Directory Enumeration**: `allow list` is explicitly forbidden on `/users/{userId}`. Subcollection `list` rules explicitly validate `resource.data.ownerId == request.auth.uid`.
3. **Master Gate Relational Integrity**: A student profile cannot be created or updated unless `/users/{userId}` exists; activities and pledges cannot be created or updated unless `/users/{userId}/students/{studentId}` exists and belongs to the owner.
4. **Validation Blueprints & Anti-Shadow Fields**: Every `create` enforces `hasAll` + `hasOnly`; every `update` enforces `isValid*()` + `affectedKeys().hasOnly(...)` + immutable `ownerId`/`studentId`/`createdAt`.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.
6. **Path Variable & Volumetric Guards**: Every single-doc operation validates `isValidId(...)` (`<= 128` chars, `^[a-zA-Z0-9_-]+$`), and every string/number has explicit upper/lower bounds.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Read (`GET /users/victimUid`)**: Authenticated as `attackerUid` reading another parent's profile.
2. **Collection Enumeration (`LIST /users`)**: Authenticated user attempting to list all parent accounts.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `CREATE /users/{uid}`.
4. **Identity Spoofing on Create**: `CREATE /users/{uid}/students/{sid}` with `ownerId: "someoneElse"`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/{uid}` including unexpected field `isAdmin: true` or `role: "admin"`.
6. **Orphaned Activity Create**: `CREATE /users/{uid}/students/nonExistentStudent/activities/{aid}` when student doc does not exist.
7. **ID Poisoning**: `CREATE /users/{uid}/students/<200-char-junk-id>` violating `isValidId`.
8. **Value Poisoning (Oversized String)**: `UPDATE /users/{uid}/students/{sid}` setting `studentName` to a 5,000-character string.
9. **Immutable Field Tampering**: `UPDATE /users/{uid}/students/{sid}` changing `ownerId` or `createdAt`.
10. **Invalid Category Enum**: `CREATE /users/{uid}/students/{sid}/activities/{aid}` with `category: "HACK IT"`.
11. **Fake Client Timestamp**: `CREATE /users/{uid}/students/{sid}/pledges/{pid}` with client-forged `createdAt` not equal to `request.time`.
12. **Out-of-Bounds Numeric Payload**: `CREATE /users/{uid}/students/{sid}/activities/{aid}` with `minutes: 999999` or `-10`.
