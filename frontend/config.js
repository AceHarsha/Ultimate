/**
 * ULTIMATE TRACKER — Runtime Configuration
 *
 * Leave API_BASE_URL as an empty string ('') to run immediately in Local Demo Mode
 * powered by localStorage with 3+ days of pre-seeded history.
 *
 * After deploying AWS API Gateway HTTP API (see backend/aws-setup-guide.md),
 * paste your Invoke URL below WITHOUT a trailing slash.
 * Example: 'https://abc123xyz.execute-api.us-east-1.amazonaws.com'
 */
window.APP_CONFIG = {
  API_BASE_URL: '',

  // Used as X-User-Id when Cognito auth is disabled (local/demo backend mode).
  DEMO_USER_ID: 'demo-user',

  // Optional Amazon Cognito Hosted UI / JWT configuration placeholders
  COGNITO: {
    ENABLED: false,
    REGION: 'us-east-1',
    USER_POOL_ID: '',
    CLIENT_ID: '',
    DOMAIN: '',
    REDIRECT_URI: '',
    // Provide a custom token getter if integrating your own auth flow
    ID_TOKEN_STORAGE_KEY: 'ultimate_tracker_id_token',
  },

  // Number of days of daily completion logs to request from GET /state
  HISTORY_DAYS: 90,
};
