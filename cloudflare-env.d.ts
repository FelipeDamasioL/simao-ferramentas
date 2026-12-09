declare namespace Cloudflare {
  interface Env {
    MASTER_USER_ID?: string;
    MASTER_LOGIN?: string;
    MASTER_PASSWORD_HASH?: string;
    AUTH_RATE_SECRET?: string;
    SUPERFRETE_CONFIG_KEY?: string;
    RESEND_API_KEY?: string;
    MAIL_FROM?: string;
    SITE_ORIGIN?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
