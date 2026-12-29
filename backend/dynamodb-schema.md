# DynamoDB Single-Table Schema — `UltimateTracker`

ULTIMATE TRACKER uses a **single-table design** in Amazon DynamoDB to fetch a user's entire workspace (tasks, daily completion logs, and settings) in a single `Query` request.

---

## Table Definition

| Setting | Value |
| --- | --- |
| **Table Name** | `UltimateTracker` |
| **Partition Key (PK)** | `userId` (`String`) — e.g. `"demo-user"` or Cognito JWT `sub` |
| **Sort Key (SK)** | `sk` (`String`) — prefixed by entity type |
| **Capacity Mode** | On-Demand (`PAY_PER_REQUEST`) |
| **Encryption** | Default AWS-owned key (SSE-DynamoDB) |
| **Secondary Indexes** | None required for core access patterns |

### AWS CLI Creation Command

```bash
aws dynamodb create-table \
  --table-name UltimateTracker \
  --attribute-definitions \
    AttributeName=userId,AttributeType=S \
    AttributeName=sk,AttributeType=S \
  --key-schema \
    AttributeName=userId,KeyType=HASH \
    AttributeName=sk,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST
```

---

## Key Structure & Entity Patterns

| Entity | Partition Key (`userId`) | Sort Key (`sk`) | Attributes |
| --- | --- | --- | --- |
| **Task** | `<userId>` | `TASK#<taskId>` | `entityType`, `taskId`, `categoryId`, `title`, `target`, `repeatDaily`, `createdDate`, `createdAt`, `updatedAt` |
| **Daily Log** | `<userId>` | `LOG#<YYYY-MM-DD>` | `entityType`, `date`, `completedTaskIds` (String List), `updatedAt` |
| **Settings** | `<userId>` | `SETTINGS` | `entityType`, `theme` (`"light"` \| `"dark"`), `weeklyTarget` (Number), `updatedAt` |

### Valid Category IDs (`categoryId`)
- `mind` — **Mind** (Pink)
- `body` — **Body** (Amber)
- `career` — **Career** (Emerald)
- `wealth` — **Wealth & Skills** (Purple)

---

## Sample Items

### 1. Daily Repeating Task (`TASK#m1`)
```json
{
  "userId": "demo-user",
  "sk": "TASK#m1",
  "entityType": "TASK",
  "taskId": "m1",
  "categoryId": "mind",
  "title": "Meditation",
  "target": "15 min",
  "repeatDaily": true,
  "createdDate": "2026-12-26",
  "createdAt": "2026-12-26T06:00:00.000Z",
  "updatedAt": "2026-12-26T06:00:00.000Z"
}
```

### 2. One-Time Task (`TASK#m4`)
```json
{
  "userId": "demo-user",
  "sk": "TASK#m4",
  "entityType": "TASK",
  "taskId": "m4",
  "categoryId": "mind",
  "title": "Focus block",
  "target": "90 min",
  "repeatDaily": false,
  "createdDate": "2026-12-29",
  "createdAt": "2026-12-29T07:30:00.000Z",
  "updatedAt": "2026-12-29T07:30:00.000Z"
}
```

### 3. Daily Completion Log (`LOG#2026-12-29`)
```json
{
  "userId": "demo-user",
  "sk": "LOG#2026-12-29",
  "entityType": "LOG",
  "date": "2026-12-29",
  "completedTaskIds": ["m1", "m2", "m3", "m4", "b1", "b2", "b3", "c1", "c2", "w1", "w2"],
  "updatedAt": "2026-12-29T10:15:42.000Z"
}
```

### 4. User Settings (`SETTINGS`)
```json
{
  "userId": "demo-user",
  "sk": "SETTINGS",
  "entityType": "SETTINGS",
  "theme": "light",
  "weeklyTarget": 28,
  "updatedAt": "2026-12-29T08:00:00.000Z"
}
```

---

## Access Patterns

| Operation | HTTP Endpoint | DynamoDB Operation |
| --- | --- | --- |
| Load full app state (tasks, logs for last 30–90 days, settings) | `GET /state?days=90` | `Query` where `userId = :uid` (filters `LOG#` dates in Lambda) |
| Create task | `POST /tasks` | `PutItem` with `ConditionExpression: attribute_not_exists(sk)` |
| Edit task / toggle `repeatDaily` | `PUT /tasks/{taskId}` | `UpdateItem` with `ConditionExpression: attribute_exists(sk)` |
| Delete task | `DELETE /tasks/{taskId}` | `DeleteItem` with `ConditionExpression: attribute_exists(sk)` |
| Toggle task completion for date (strict day-locked) | `PUT /logs/{date}` | `GetItem` + `PutItem` (rejected with `403` if `date !== today`) |
| Save theme / weekly target | `PUT /settings` | `GetItem` + `PutItem` |

## Day-Locking Rule (Server-Side)

The Lambda handler computes the user's current local date using the `X-Timezone-Offset` request header (matching JavaScript's `new Date().getTimezoneOffset()`, clamped to `[-840, 720]` minutes). If a `PUT /logs/{date}` request targets any date other than the user's `today`, Lambda returns:

- **HTTP Status:** `403 Forbidden`
- **Body:**
```json
{
  "error": "Past and future days are locked.",
  "requestedDate": "2026-12-28",
  "serverToday": "2026-12-29"
}
```
