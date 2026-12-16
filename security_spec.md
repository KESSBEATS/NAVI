# NaviShop Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Patients must be able to read a known clinic guide (`/clinics/{clinicId}`) and its known deterministic step documents (`/clinics/{clinicId}/steps/{stepId}`) via single-document `get` without signing in.
2. Collection-wide `list` queries on `/clinics` and `/clinics/{clinicId}/steps` are denied (`allow list: if false`) so anonymous callers cannot scrape clinics or enumerate documents.
3. Only authenticated, email-verified users can create a clinic (with `ownerUid == request.auth.uid`), and only the clinic's `ownerUid` or a verified admin (`kessbeats@gmail.com` or `/admins/{uid}`) can update/delete the clinic or write to its `steps` subcollection.
4. Every write enforces strict schema validation (`keys().hasAll(...)`, `keys().hasOnly(...)`), string length caps (including `customImageDataUrl <= 350000` bytes), bounded `markers` array (`<= 25`), immutable `ownerUid` & `createdAt`, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Clinic Write**: Anonymous user attempts `setDoc` on `/clinics/haatzmaut-40`.
2. **Shadow Field Injection**: Owner appends `isVerifiedAdmin: true` to `/clinics/haatzmaut-40` create/update.
3. **Owner Hijack on Create**: Authenticated user creates `/clinics/other` with `ownerUid: "someone-else"`.
4. **Owner Hijack on Update**: Non-owner updates `/clinics/haatzmaut-40` trying to overwrite `ownerUid`.
5. **Unverified Email Bypass**: User with `email_verified: false` attempts to write to `/clinics/haatzmaut-40`.
6. **ID Poisoning**: Caller attempts `get` or `create` with a 200-char or slash-containing `clinicId` / `stepId`.
7. **Timestamp Forgery**: Owner sends a backdated client `createdAt` or `updatedAt` instead of `serverTimestamp()`.
8. **1MB Payload Exhaustion**: Owner attempts to store a 900KB `customImageDataUrl` (> 350,000 chars) in `steps/A-0`.
9. **Unbounded Marker Array**: Owner writes 100 markers (`markers.size() > 25`) or invalid marker element type.
10. **Orphan Step Write**: User creates `/clinics/nonexistent-clinic/steps/A-0` without an existing parent clinic owned by them.
11. **Collection Scraping (`list`)**: Anonymous or signed-in user runs `getDocs(collection(db, "clinics"))` or `getDocs(collection(db, "clinics/haatzmaut-40/steps"))`.
12. **Step Route/Index Corruption**: Owner writes `route: "Z"` or `step: 99` in `steps/A-0`.
