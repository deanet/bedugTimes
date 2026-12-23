# Security Specification — bedugTimes Firestore Rules

## 1. Data Invariants
- Only a single public counter document `/stats/downloads` is readable and incrementable.
- No collection `list` queries are permitted on `/stats`; clients may only `get` `/stats/downloads`.
- No `delete` operations are permitted on `/stats/downloads`.
- On initial `create`, `count` MUST equal `1`, `updatedAt` MUST equal `request.time`, and no extra fields are allowed.
- On every `update`, `count` MUST strictly equal `existing().count + 1`, `updatedAt` MUST equal `request.time`, and only `['count', 'updatedAt']` may change.
- All other paths default-deny read and write.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Shadow field on create**: `{ "count": 1, "updatedAt": "<serverTime>", "isAdmin": true }`
2. **Shadow field on update**: `{ "count": 2, "updatedAt": "<serverTime>", "injected": "x" }`
3. **Counter inflation jump**: `{ "count": 99999, "updatedAt": "<serverTime>" }` (when existing count is 1)
4. **Counter decrement / reset**: `{ "count": 0, "updatedAt": "<serverTime>" }`
5. **Wrong type (string count)**: `{ "count": "1", "updatedAt": "<serverTime>" }`
6. **Wrong type (float count)**: `{ "count": 1.5, "updatedAt": "<serverTime>" }`
7. **Forged client timestamp**: `{ "count": 2, "updatedAt": "2020-01-01T00:00:00Z" }`
8. **Missing updatedAt field**: `{ "count": 2 }`
9. **Unauthorized document ID**: Create `/stats/arbitrary_doc` with `{ "count": 1, "updatedAt": "<serverTime>" }`
10. **ID poisoning**: Get/create `/stats/../../../evil` or >128-char ID
11. **Collection scraping**: `list` query on `/stats`
12. **Counter deletion**: `delete` on `/stats/downloads`
