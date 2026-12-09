# Security Specification — Angel 0ne Trading Terminal

## 1. Data Invariants
1. Every trader account (`users/{userId}`) is strictly private to `request.auth.uid == userId` with verified email (`email_verified == true`). No cross-user reads or user listing is permitted.
2. Margin balances (`availableMargin`, `usedMargin`) must remain finite non-negative numbers within realistic bounds (`0` to `1000000000`).
3. Every order (`orders/{orderId}`) must have a positive integer quantity, valid exchange (`NSE`, `BSE`, `NFO`), valid side (`BUY`, `SELL`), valid orderType (`MARKET`, `LIMIT`, `SL`), and valid status (`OPEN`, `EXECUTED`, `CANCELLED`, `REJECTED`).
4. Terminal state locking: Once an order transitions to `EXECUTED`, `CANCELLED`, or `REJECTED`, it cannot be updated or mutated. Once a position is `CLOSED`, it cannot be reopened.
5. Fund transactions (`transactions/{txId}`) are an append-only ledger: updates and deletes are strictly forbidden.
6. All server timestamps (`createdAt`, `updatedAt`) must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on User Create**: `{ uid, displayName, email, availableMargin: 500000, usedMargin: 0, watchlist: [], createdAt, updatedAt, isAdmin: true }` -> Rejected by `hasOnly(...)`.
2. **Identity Spoofing on User Create**: `{ uid: "other-uid", ... }` under `/users/my-uid` -> Rejected by `data.uid == request.auth.uid`.
3. **Unverified Email Bypass**: Authenticated token with `email_verified: false` attempting write -> Rejected by `isVerifiedOwner()`.
4. **Negative Margin Injection**: Updating `availableMargin: -5000` -> Rejected by `data.availableMargin >= 0`.
5. **Unbounded Watchlist Array**: Setting `watchlist` to 50 items -> Rejected by `data.watchlist.size() <= 25`.
6. **Watchlist Non-String Element**: Setting `watchlist: [12345]` -> Rejected by `data.watchlist[0] is string`.
7. **ID Poisoning**: Creating `/users/{uid}/orders/<1500-char-id>` -> Rejected by `isValidId(orderId)`.
8. **Order Terminal State Tampering**: Updating an `EXECUTED` order back to `OPEN` -> Rejected by `existing().status == 'OPEN'`.
9. **Closed Position Reopening**: Updating a `CLOSED` position back to `OPEN` -> Rejected by `existing().status == 'OPEN'`.
10. **Ledger Tampering**: Attempting `update` or `delete` on `/users/{uid}/transactions/{txId}` -> Rejected by `allow update, delete: if false`.
11. **Forged Timestamp**: Setting `createdAt` to a past timestamp instead of `request.time` -> Rejected by `incoming().createdAt == request.time`.
12. **Cross-User Query Scraping**: Attempting `list` on `/users/otherUid/orders` -> Rejected by `isVerifiedOwner(userId)`.
