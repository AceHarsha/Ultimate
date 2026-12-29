# AWS Serverless Deployment Guide — ULTIMATE TRACKER

This guide walks you through deploying the complete **ULTIMATE TRACKER** stack:
1. **Amazon DynamoDB** (`UltimateTracker` single-table)
2. **AWS Lambda** (Node.js 20+ ESM handler using AWS SDK v3)
3. **Amazon API Gateway HTTP API** (with CORS & optional Cognito JWT auth)
4. **Amazon S3** static website hosting for `/frontend` (and optional CloudFront HTTPS)

> **Prerequisites:** An AWS account, AWS CLI v2 configured (`aws configure`), and `zip` available in your terminal. Choose a single AWS region (examples below use `us-east-1`).

---

## Step 1: Create the DynamoDB Table

Run in your terminal:

```bash
export AWS_REGION=us-east-1

aws dynamodb create-table \
  --table-name UltimateTracker \
  --attribute-definitions \
    AttributeName=userId,AttributeType=S \
    AttributeName=sk,AttributeType=S \
  --key-schema \
    AttributeName=userId,KeyType=HASH \
    AttributeName=sk,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region "$AWS_REGION"
```

Verify the table is active:

```bash
aws dynamodb describe-table \
  --table-name UltimateTracker \
  --query "Table.TableStatus" \
  --region "$AWS_REGION"
```

---

## Step 2: Create the IAM Role for Lambda

Create a least-privilege trust policy and DynamoDB policy:

```bash
cat > trust-policy.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

aws iam create-role \
  --role-name UltimateTrackerLambdaRole \
  --assume-role-policy-document file://trust-policy.json

# Basic CloudWatch Logs permission
aws iam attach-role-policy \
  --role-name UltimateTrackerLambdaRole \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Get your AWS Account ID
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

# Scoped DynamoDB permissions (only UltimateTracker table)
cat > ddb-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:Query",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:${AWS_REGION}:${ACCOUNT_ID}:table/UltimateTracker"
    }
  ]
}
EOF

aws iam put-role-policy \
  --role-name UltimateTrackerLambdaRole \
  --policy-name UltimateTrackerDynamoDBAccess \
  --policy-document file://ddb-policy.json
```

Wait ~10 seconds for IAM propagation before creating the Lambda function.

---

## Step 3: Package & Deploy the Lambda Function (Node.js 20+)

> The Node.js 20+ Lambda runtime already bundles AWS SDK v3 (`@aws-sdk/client-dynamodb` and `@aws-sdk/lib-dynamodb`), so you only need to zip `index.mjs`!

```bash
cd backend/lambda
zip -j function.zip index.mjs

aws lambda create-function \
  --function-name ultimate-tracker-api \
  --runtime nodejs20.x \
  --role "arn:aws:iam::${ACCOUNT_ID}:role/UltimateTrackerLambdaRole" \
  --handler index.handler \
  --zip-file fileb://function.zip \
  --timeout 10 \
  --memory-size 256 \
  --environment "Variables={TABLE_NAME=UltimateTracker,ALLOWED_ORIGIN=*,ALLOW_DEMO_USER=true}" \
  --region "$AWS_REGION"
```

### Updating Lambda Later

```bash
cd backend/lambda
zip -j function.zip index.mjs
aws lambda update-function-code \
  --function-name ultimate-tracker-api \
  --zip-file fileb://function.zip \
  --region "$AWS_REGION"
```

---

## Step 4: Create the API Gateway HTTP API (with CORS)

### Via AWS Console (Fastest)
1. Open **API Gateway** → **Create API** → **HTTP API** → **Build**.
2. Click **Add integration** → **Lambda** → select `ultimate-tracker-api`.
3. Name the API `ultimate-tracker-http-api`.
4. Add these routes (all pointing to `ultimate-tracker-api`):
   - `GET /state`
   - `POST /tasks`
   - `PUT /tasks/{taskId}`
   - `DELETE /tasks/{taskId}`
   - `PUT /logs/{date}`
   - `PUT /settings`
   - `GET /health`
5. Keep stage `$default` with **Auto-deploy** enabled.
6. Go to **CORS** → **Configure**:
   - **Access-Control-Allow-Origin:** `*` (or your S3/CloudFront origin URL in production)
   - **Access-Control-Allow-Headers:** `content-type,authorization,x-timezone-offset,x-user-id`
   - **Access-Control-Allow-Methods:** `GET,POST,PUT,DELETE,OPTIONS`
   - Click **Save**.
7. Copy your **Invoke URL** (e.g. `https://abc123xyz.execute-api.us-east-1.amazonaws.com`).

### Via AWS CLI (Alternative)

```bash
export LAMBDA_ARN=$(aws lambda get-function \
  --function-name ultimate-tracker-api \
  --query "Configuration.FunctionArn" \
  --output text --region "$AWS_REGION")

export API_ID=$(aws apigatewayv2 create-api \
  --name ultimate-tracker-http-api \
  --protocol-type HTTP \
  --target "$LAMBDA_ARN" \
  --cors-configuration '{
    "AllowOrigins": ["*"],
    "AllowHeaders": ["content-type","authorization","x-timezone-offset","x-user-id"],
    "AllowMethods": ["GET","POST","PUT","DELETE","OPTIONS"],
    "MaxAge": 86400
  }' \
  --query "ApiId" --output text --region "$AWS_REGION")

# Grant API Gateway permission to invoke Lambda
aws lambda add-permission \
  --function-name ultimate-tracker-api \
  --statement-id apigateway-http-invoke \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:${AWS_REGION}:${ACCOUNT_ID}:${API_ID}/*" \
  --region "$AWS_REGION"

# Print your live API endpoint
aws apigatewayv2 get-api \
  --api-id "$API_ID" \
  --query "ApiEndpoint" --output text --region "$AWS_REGION"
```

---

## Step 5: Smoke-Test Your API

Replace `<API_URL>` with your Invoke URL:

```bash
# 1. Fetch initial state
curl -s "<API_URL>/state" | jq

# 2. Create a task
curl -s -X POST "<API_URL>/tasks" \
  -H "Content-Type: application/json" \
  -H "X-Timezone-Offset: -330" \
  -d '{"categoryId":"mind","title":"Morning Breathwork","target":"10 min","repeatDaily":true}' | jq

# 3. Verify strict day-locking (should return HTTP 403!)
curl -i -X PUT "<API_URL>/logs/2020-01-01" \
  -H "Content-Type: application/json" \
  -H "X-Timezone-Offset: -330" \
  -d '{"taskId":"m1","completed":true}'
```

Expected response for step 3:
```json
{ "error": "Past and future days are locked.", "requestedDate": "2020-01-01", "serverToday": "YYYY-MM-DD" }
```

---

## Step 6: Configure the Frontend (`frontend/config.js`)

Open `frontend/config.js` and paste your API Gateway Invoke URL (no trailing slash):

```js
window.APP_CONFIG = {
  API_BASE_URL: 'https://abc123xyz.execute-api.us-east-1.amazonaws.com',
  DEMO_USER_ID: 'demo-user',
  COGNITO: {
    ENABLED: false,
    REGION: 'us-east-1',
    USER_POOL_ID: '',
    CLIENT_ID: '',
    DOMAIN: '',
    REDIRECT_URI: '',
  },
};
```

> If `API_BASE_URL` is left empty (`''`), the app automatically runs in **Local Demo Mode** using `localStorage` with pre-seeded demo history.

---

## Step 7: Host `/frontend` on Amazon S3

Choose a globally unique bucket name:

```bash
export BUCKET_NAME="ultimate-tracker-web-${ACCOUNT_ID}"

aws s3 mb "s3://${BUCKET_NAME}" --region "$AWS_REGION"

aws s3 website "s3://${BUCKET_NAME}" \
  --index-document index.html \
  --error-document index.html

# Allow public read access for static website hosting
aws s3api put-public-access-block \
  --bucket "$BUCKET_NAME" \
  --public-access-block-configuration \
    "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false"

cat > bucket-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadFrontend",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::${BUCKET_NAME}/*"
    }
  ]
}
EOF

aws s3api put-bucket-policy \
  --bucket "$BUCKET_NAME" \
  --policy file://bucket-policy.json

# Upload frontend files (no build step required!)
aws s3 sync frontend/ "s3://${BUCKET_NAME}" --delete

echo "Live URL: http://${BUCKET_NAME}.s3-website-${AWS_REGION}.amazonaws.com"
```

### Optional Production Hardening
- Put **Amazon CloudFront** in front of the S3 bucket for HTTPS, custom domain, and keep S3 private via Origin Access Control (OAC).
- Restrict `ALLOWED_ORIGIN` in Lambda environment variables and API Gateway CORS to your CloudFront/custom domain.
- Attach an **Amazon Cognito User Pool JWT Authorizer** to API Gateway HTTP API routes and set `ALLOW_DEMO_USER=false` on Lambda. The Lambda handler already reads `event.requestContext.authorizer.jwt.claims.sub` automatically.
- Clean up temporary local JSON files (`trust-policy.json`, `ddb-policy.json`, `bucket-policy.json`) after setup.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| CORS error in browser | Missing `x-timezone-offset` in API Gateway CORS `AllowHeaders` | Add `x-timezone-offset` and `authorization` in API Gateway CORS config |
| `403 Past and future days are locked.` on Today | Device clock or timezone offset mismatch | Check system clock; ensure `X-Timezone-Offset` is sent in requests |
| `500 Internal server error` | IAM role missing DynamoDB access or wrong `TABLE_NAME` | Check CloudWatch Logs `/aws/lambda/ultimate-tracker-api` |
| Frontend stays in Local Demo Mode | `API_BASE_URL` empty in `frontend/config.js` | Set `API_BASE_URL` without trailing slash and refresh |
