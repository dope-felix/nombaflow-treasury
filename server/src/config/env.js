import "dotenv/config";

const required = [
  "NOMBA_BASE_URL",
  "NOMBA_CLIENT_ID",
  "NOMBA_CLIENT_SECRET",
  "NOMBA_ACCOUNT_ID",
  "NOMBA_WEBHOOK_SECRET",
  "MONGODB_URI",
  "PORT",
];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`❌ Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

export const env = {
  nomba: {
    baseUrl: process.env.NOMBA_BASE_URL,
    clientId: process.env.NOMBA_CLIENT_ID,
    clientSecret: process.env.NOMBA_CLIENT_SECRET,
    accountId: process.env.NOMBA_ACCOUNT_ID,
    webhookSecret: process.env.NOMBA_WEBHOOK_SECRET,
  },
  mongodb: {
    uri: process.env.MONGODB_URI,
  },
  port: parseInt(process.env.PORT) || 5000,
  isDev: process.env.NODE_ENV === "development",
};