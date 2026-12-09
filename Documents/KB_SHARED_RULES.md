# Knowledge Base — rules for the shared `roa-delivery` project

**Written:** 2026-12-09
**Applies to:** the PDI app's Knowledge Base (`/kb` routes, `kb_articles`
collection, `kb/` Storage path).
**Where these rules live:** the shared project's Firestore and Storage rules
deploy from the **roa-delivery-calendar** repo, NOT from this one. Until the
snippets below land there, every KB read and write in production fails with
`permission-denied`. The UI ships dark (an empty section with a load error
for whoever opens it), so deploy the rules first or in the same sitting.

## Access model

- **Read:** every signed-in, active user (all three roles). Technicians are
  the primary audience.
- **Write (articles + files):** admin and service_writer.
- **Delete:** admin only in the UI; rules allow admin + service_writer write
  so the UI gate is the stricter one, matching how `pdi_template_items`
  works today.

## Firestore — add to `firestore.rules`

Place in the "PDI / Service" section, next to `pdi_template_items`. Reuses
the existing helpers (`isSignedIn`, `isActiveUser`, `isAdminOrSW`).

```
    // Knowledge Base articles (PDI app: tech reference, troubleshooting,
    // manuals, R & D). Read by every active user, written by the office.
    match /kb_articles/{articleId} {
      allow read:  if isSignedIn() && isActiveUser();
      allow write: if isSignedIn() && isAdminOrSW();
    }
```

No composite index needed: the app's only query is
`orderBy('updatedAt', 'desc')` on the collection.

## Storage — add to the shared `storage.rules`

Attachments upload to `kb/{articleId}/{fileName}`. Manuals are full
manufacturer PDFs, so this path gets a **50 MB** cap (the 5 MB report cap
stays untouched on its own path). Only images and PDFs are accepted
client-side; the rule enforces size and role.

Adapt the role check to whatever helper pattern the storage rules already
use. If they already have a Firestore-backed role helper, use it; otherwise:

```
    // PDI Knowledge Base attachments (images + manuals as PDF, max 50 MB).
    match /kb/{articleId}/{fileName} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.active == true
        && firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role in ['admin', 'service_writer']
        && request.resource.size < 50 * 1024 * 1024
        && (request.resource.contentType.matches('image/.*')
            || request.resource.contentType == 'application/pdf');
      allow delete: if request.auth != null
        && firestore.get(/databases/(default)/documents/users/$(request.auth.uid)).data.role in ['admin', 'service_writer'];
    }
```

Note: cross-service `firestore.get()` in Storage rules requires rules
version 2 and incurs one read per evaluation; if the existing storage rules
gate on auth token claims instead, prefer that pattern for consistency.

## After deploying

1. Update the reference copy in `roa_pdiall/.rules-test/firestore.rules`
   (and add the storage snippet wherever the storage reference lives).
2. Run the `.rules-test` emulator suite.
3. Smoke-test in the PDI app: technician account can read `/kb` but gets no
   edit affordances; service writer can create an article with a PDF.
