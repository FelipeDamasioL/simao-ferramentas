import {sqliteTable, text, integer, real, index, uniqueIndex, check, primaryKey} from 'drizzle-orm/sqlite-core';
import {sql} from 'drizzle-orm';
export const catalogSettings=sqliteTable('catalog_settings',{
 id:integer('id').primaryKey(),showPrices:integer('show_prices').notNull().default(0),
 version:integer('version').notNull().default(1),updatedAt:integer('updated_at').notNull().default(0),updatedBy:text('updated_by').notNull().default(''),
},t=>[check('catalog_settings_singleton',sql`${t.id} = 1`),check('catalog_settings_show_prices_valid',sql`${t.showPrices} IN (0,1)`)]);
export const products = sqliteTable('products', {
  id:text('id').primaryKey(), sku:text('sku').notNull(), name:text('name').notNull(),
  category:text('category').notNull(), brand:text('brand').notNull().default(''), unit:text('unit').notNull(), description:text('description').notNull(),
  priceCents:integer('price_cents'), comparePriceCents:integer('compare_price_cents').notNull().default(0),
  stock:real('stock').default(0), saleUnit:text('sale_unit').notNull().default('unit'), active:integer('active').notNull().default(0),
  removedAt:integer('removed_at'),
  shippingJson:text('shipping_json').notNull().default('{"mode":"consult"}'),
  imageUrl:text('image_url').notNull().default('/assets/product-placeholder.svg'),
  imageIllustrative:integer('image_illustrative').notNull().default(0),
  reviewNotes:text('review_notes').notNull().default(''),
  version:integer('version').notNull().default(1), lastChangeId:text('last_change_id').notNull(),
  createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},t=>[
  uniqueIndex('products_sku_unique').on(t.sku),index('products_active_category').on(t.active,t.category),
  check('products_price_valid',sql`${t.priceCents} IS NULL OR (${t.priceCents} > 0 AND ${t.priceCents} <= 1000000000)`),
  check('products_compare_valid',sql`${t.comparePriceCents} = 0 OR (${t.priceCents} IS NOT NULL AND ${t.comparePriceCents} >= ${t.priceCents})`),
  check('products_stock_valid',sql`${t.stock} IS NULL OR (${t.stock} >= 0 AND ${t.stock} <= 1000000)`),
  check('products_sale_unit_valid',sql`${t.saleUnit} IN ('unit','kg','m')`),
  check('products_active_valid',sql`${t.active} IN (0,1)`),
]);
export const productAudit = sqliteTable('product_audit', {
  id:text('id').primaryKey(), productId:text('product_id').notNull(), actorId:text('actor_id').notNull(),
  action:text('action').notNull(), beforeJson:text('before_json'), afterJson:text('after_json').notNull(),
  createdAt:integer('created_at').notNull(),
},t=>[index('product_audit_created').on(t.createdAt)]);
export const categories = sqliteTable('categories', {
  id:text('id').primaryKey(), name:text('name').notNull(), nameKey:text('name_key').notNull(),
  description:text('description').notNull().default(''),
  createdBy:text('created_by').notNull(), createdAt:integer('created_at').notNull(),
},t=>[uniqueIndex('categories_name_key_unique').on(t.nameKey)]);

export const customerAccounts=sqliteTable('customer_accounts',{
 mustChangePassword:integer('must_change_password').notNull().default(0),
 recommendationsEnabled:integer('recommendations_enabled').notNull().default(1),
 id:text('id').primaryKey(),email:text('email').notNull(),passwordHash:text('password_hash').notNull(),
 profileJson:text('profile_json').notNull(),emailVerified:integer('email_verified').notNull().default(0),
 authVersion:integer('auth_version').notNull().default(1),recoveryHash:text('recovery_hash').notNull(),
 resetHash:text('reset_hash'),resetExpires:integer('reset_expires'),verifyHash:text('verify_hash'),verifyExpires:integer('verify_expires'),
 createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},t=>[uniqueIndex('customer_email_unique').on(t.email)]);
export const accountSessions=sqliteTable('account_sessions',{
 tokenHash:text('token_hash').primaryKey(),principalId:text('principal_id').notNull(),kind:text('kind').notNull(),
 authVersion:text('auth_version').notNull(),expiresAt:integer('expires_at').notNull(),createdAt:integer('created_at').notNull(),
},t=>[index('account_sessions_principal').on(t.principalId),index('account_sessions_expiry').on(t.expiresAt),check('account_session_kind',sql`${t.kind} IN ('customer','master')`)]);
export const masterCredentials=sqliteTable('master_credentials',{
 id:integer('id').primaryKey(),passwordHash:text('password_hash').notNull(),updatedAt:integer('updated_at').notNull(),
},t=>[check('master_credentials_singleton',sql`${t.id}=1`)]);
export const masterLoginChallenges=sqliteTable('master_login_challenges',{
 tokenHash:text('token_hash').primaryKey(),codeHash:text('code_hash').notNull(),authVersion:text('auth_version').notNull(),
 expiresAt:integer('expires_at').notNull(),tries:integer('tries').notNull().default(0),createdAt:integer('created_at').notNull(),
},t=>[index('master_challenge_expiry').on(t.expiresAt)]);
export const accountRateLimits=sqliteTable('account_rate_limits',{
 key:text('key').primaryKey(),hits:integer('hits').notNull(),expiresAt:integer('expires_at').notNull(),
},t=>[index('account_rate_expiry').on(t.expiresAt)]);
export const accountLoginSecurity=sqliteTable('account_login_security',{
 key:text('key').primaryKey(),hits:integer('hits').notNull(),generation:text('generation').notNull(),
 codeHash:text('code_hash'),codeExpires:integer('code_expires'),codeTries:integer('code_tries').notNull().default(0),
 lastSentAt:integer('last_sent_at').notNull().default(0),
});
export const marketingRules=sqliteTable('marketing_rules',{
 id:text('id').primaryKey(),kind:text('kind').notNull(),ruleKey:text('rule_key'),dataJson:text('data_json').notNull(),
 version:integer('version').notNull().default(1),updatedAt:integer('updated_at').notNull(),updatedBy:text('updated_by').notNull(),changeId:text('change_id').notNull(),
},t=>[index('marketing_kind').on(t.kind),uniqueIndex('marketing_rule_key').on(t.ruleKey)]);
export const managementAudit=sqliteTable('management_audit',{
 id:text('id').primaryKey(),actorId:text('actor_id').notNull(),subjectId:text('subject_id').notNull(),action:text('action').notNull(),detailJson:text('detail_json').notNull(),createdAt:integer('created_at').notNull(),
},t=>[index('management_audit_date').on(t.createdAt)]);
export const quoteRequests=sqliteTable('quote_requests',{
 id:text('id').primaryKey(),customerId:text('customer_id'),storeIndex:integer('store_index').notNull(),snapshotJson:text('snapshot_json').notNull(),createdAt:integer('created_at').notNull(),expiresAt:integer('expires_at').notNull(),
},t=>[index('quote_requests_date').on(t.createdAt)]);
export const customerSignals=sqliteTable('customer_signals',{
 customerId:text('customer_id').notNull().references(()=>customerAccounts.id),productId:text('product_id').notNull(),
 favorite:integer('favorite').notNull().default(0),views:integer('views').notNull().default(0),viewedAt:integer('viewed_at').notNull().default(0),
},t=>[primaryKey({columns:[t.customerId,t.productId]})]);
export const customerPurchases=sqliteTable('customer_purchases',{
 id:text('id').primaryKey(),customerId:text('customer_id').notNull().references(()=>customerAccounts.id),
 purchasedAt:integer('purchased_at').notNull(),reference:text('reference').notNull().default(''),voidedAt:integer('voided_at'),
 createdBy:text('created_by').notNull(),createdAt:integer('created_at').notNull(),updatedBy:text('updated_by').notNull(),updatedAt:integer('updated_at').notNull(),
},t=>[index('purchases_customer_date').on(t.customerId,t.purchasedAt),index('purchases_date').on(t.purchasedAt)]);
export const customerPurchaseItems=sqliteTable('customer_purchase_items',{
 purchaseId:text('purchase_id').notNull().references(()=>customerPurchases.id),productId:text('product_id').notNull(),name:text('name').notNull(),quantity:real('quantity').notNull(),saleUnit:text('sale_unit').notNull(),
},t=>[primaryKey({columns:[t.purchaseId,t.productId]}),check('purchase_quantity_positive',sql`${t.quantity}>0`)]);

export const shippingSettings=sqliteTable('shipping_settings',{
 id:integer('id').primaryKey(),dataJson:text('data_json').notNull(),tokenEncrypted:text('token_encrypted').notNull().default(''),
 testedAt:integer('tested_at').notNull().default(0),version:integer('version').notNull().default(1),updatedAt:integer('updated_at').notNull(),updatedBy:text('updated_by').notNull(),
},t=>[check('shipping_settings_singleton',sql`${t.id}=1`)]);
export const shippingQuotes=sqliteTable('shipping_quotes',{
 id:text('id').primaryKey(),fingerprint:text('fingerprint').notNull(),postalCode:text('postal_code').notNull(),resultJson:text('result_json').notNull(),createdAt:integer('created_at').notNull(),expiresAt:integer('expires_at').notNull(),
},t=>[index('shipping_quotes_lookup').on(t.fingerprint,t.postalCode,t.expiresAt),index('shipping_quotes_expiry').on(t.expiresAt)]);
