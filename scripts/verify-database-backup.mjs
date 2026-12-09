import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {digest} from '../lib/account-crypto.mjs';
import {BACKUP_TABLES} from '../lib/database-backup.mjs';
import {pathToFileURL} from 'node:url';

export function verifyBackup(snapshot){
 if(snapshot?.format!=='simao-database-backup'||snapshot.version!==1||![11,12].includes(snapshot.schemaMigration))throw new Error('Unsupported backup format or schema');
 const tables=BACKUP_TABLES.filter(t=>snapshot.schemaMigration>=12||t!=='shipping_settings');
 if(JSON.stringify(Object.keys(snapshot.tables||{}).sort())!==JSON.stringify([...tables].sort()))throw new Error('Missing or unexpected tables');
 const db=new DatabaseSync(':memory:');
 try{
  const dir=new URL('../drizzle/',import.meta.url);
  for(const file of fs.readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())db.exec(fs.readFileSync(new URL(file,dir),'utf8'));
  // The SQL schema comes from this reviewed source, never from the backup.
  db.exec('PRAGMA foreign_keys=ON; BEGIN');const counts={};
  for(const table of tables){
   const {rows,count,sha256}=snapshot.tables[table];
   if(!Array.isArray(rows)||rows.length!==count||digest(JSON.stringify(rows))!==sha256)throw new Error(`Invalid checksum/count: ${table}`);
   const columns=db.prepare(`PRAGMA table_info(${table})`).all().map(c=>c.name).filter(c=>snapshot.schemaMigration>=12||table!=='products'||c!=='shipping_json');
   const insert=db.prepare(`INSERT INTO ${table} (${columns.map(c=>`"${c}"`).join(',')}) VALUES (${columns.map(()=>'?').join(',')})`);
   for(const row of rows){
    if(!row||JSON.stringify(Object.keys(row).sort())!==JSON.stringify([...columns].sort()))throw new Error(`Invalid columns: ${table}`);
    insert.run(...columns.map(c=>{const v=row[c];if(v!==null&&typeof v!=='string'&&!(typeof v==='number'&&Number.isFinite(v)))throw new Error('Invalid value');return v;}));
   }
   counts[table]=db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;
  }
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw new Error('Restored database failed integrity checks');
  db.exec('COMMIT');return {restoredIn:'isolated in-memory SQLite',integrity:'ok',tables:counts,imagesIncluded:false};
 }finally{db.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==3)throw new Error('Usage: node scripts/verify-database-backup.mjs /absolute/path/backup.json');
 console.log(JSON.stringify(verifyBackup(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
}
