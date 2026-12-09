import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,customer,product,request} from './helpers/shopping-db.mjs';
import {captureDatabase,databaseBackupApi} from '../lib/database-backup.mjs';
import {verifyBackup} from '../scripts/verify-database-backup.mjs';
import {digest} from '../lib/account-crypto.mjs';
test('consistent backup restores related records and preserves escaped content without exporting sessions or reset codes',async()=>{
 const env=setup(),c=await customer(env),id=await product(env,{name:"Produto ' especial\ncom acentuação"});
 env.sqlite.prepare('INSERT INTO customer_signals (customer_id,product_id,favorite) VALUES (?,?,1)').run(c.id,id);
 env.sqlite.prepare('UPDATE customer_accounts SET reset_hash=?,verify_hash=?').run('private-reset','private-verification');
 env.sqlite.prepare('INSERT INTO shipping_settings(id,data_json,token_encrypted,tested_at,updated_at,updated_by) VALUES(1,?,?,?,?,?)').run('{"enabled":true}','private-shipping-token',123,Date.now(),'test');
 env.DB.batch=async stmts=>{env.sqlite.exec('BEGIN');try{const r=await Promise.all(stmts.map(s=>s.all()));env.sqlite.exec('COMMIT');return r;}catch(e){env.sqlite.exec('ROLLBACK');throw e;}};
 const snapshot=await captureDatabase(env.DB),result=verifyBackup(snapshot);
 assert.equal(result.integrity,'ok');assert.equal(result.tables.products,1);assert.equal(result.tables.customer_signals,1);
 assert(!JSON.stringify(snapshot).includes('private-reset'));assert(!JSON.stringify(snapshot).includes('private-verification'));assert(!('account_sessions' in snapshot.tables));assert(!('master_login_challenges' in snapshot.tables));
 assert(!JSON.stringify(snapshot).includes('private-shipping-token'));assert.equal(JSON.parse(snapshot.tables.shipping_settings.rows[0].data_json).enabled,false);assert.equal(snapshot.tables.shipping_settings.rows[0].tested_at,0);
 const legacy=structuredClone(snapshot);legacy.schemaMigration=11;delete legacy.tables.shipping_settings;for(const row of legacy.tables.products.rows)delete row.shipping_json;legacy.tables.products.sha256=digest(JSON.stringify(legacy.tables.products.rows));assert.equal(verifyBackup(legacy).integrity,'ok');
 const corrupted=structuredClone(snapshot);corrupted.tables.products.rows[0].name='tampered';assert.throws(()=>verifyBackup(corrupted),/checksum/);
 const broken=structuredClone(snapshot);broken.tables.customer_signals.rows[0].customer_id='absent';broken.tables.customer_signals.sha256=digest(JSON.stringify(broken.tables.customer_signals.rows));assert.throws(()=>verifyBackup(broken),/FOREIGN KEY/);
});
test('backup requires master, same origin and recent email confirmation',async()=>{
 const env=setup(),c=await customer(env);
 assert.equal((await databaseBackupApi(request('/api/admin/backup',{}),env)).status,401);
 assert.equal((await databaseBackupApi(request('/api/admin/backup',{}, {cookie:c.cookie}),env)).status,403);
 assert.equal((await databaseBackupApi(request('/api/admin/backup',{}, {master:true,origin:'https://evil.test'}),env)).status,403);
 env.sqlite.prepare("UPDATE account_sessions SET created_at=? WHERE kind='master'").run(Date.now()-600001);
 assert.equal((await databaseBackupApi(request('/api/admin/backup',{}, {master:true}),env)).status,401);
});
