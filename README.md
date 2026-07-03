# NombaFlow Treasury

NombaFlow is a treasury and payout management platform built on Nomba APIs. It helps finance teams upload bulk payouts, verify recipient bank accounts before payment, initiate transfers, track webhook updates, and reconcile local records against Nomba transaction data.

## Core Flow

1. Upload or paste payout recipients in the dashboard.
2. Verify account details through Nomba bank lookup.
3. Create a payout batch and initiate transfers with unique `merchantTxRef` values.
4. Receive signed Nomba webhook events at `/webhooks/nomba`.
5. Reconcile local transfer records against Nomba transactions.

## Tech Stack

- React + Vite frontend
- Express backend
- MongoDB with Mongoose
- Nomba authentication, transfers, transactions, webhooks, and virtual accounts

## Environment

Create `server/.env` locally. Do not commit real secrets.

```env
NOMBA_BASE_URL=https://sandbox.api.nomba.com/v1
NOMBA_CLIENT_ID=your_client_id
NOMBA_CLIENT_SECRET=your_client_secret
NOMBA_ACCOUNT_ID=your_account_id
NOMBA_WEBHOOK_SECRET=your_webhook_secret
MONGODB_URI=your_mongodb_uri
PORT=5000
NODE_ENV=development
```

## Run Locally

```bash
cd server
npm install
npm run dev
```

```bash
cd client
npm install
npm run dev
```

The client proxies `/api/*` requests to `http://localhost:5000`.

## Webhook URL

For the current ngrok tunnel, configure Nomba to call:

```txt
https://antarctic-satin-railroad.ngrok-free.dev/webhooks/nomba
```

The backend verifies `nomba-signature` using HMAC-SHA256 and stores each `requestId` once to avoid duplicate processing.

## Submission Notes

- Secrets are loaded from environment variables.
- Amounts are converted to kobo before Nomba calls.
- Transfers are saved locally before initiation so webhook updates can match records.
- Reconciliation compares Nomba transactions against local transfers and flags drift.
