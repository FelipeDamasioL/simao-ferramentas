import {test} from 'node:test';
import assert from 'node:assert/strict';
import {databaseStatus} from '../lib/database-status.mjs';

const signedIn = () => new Request('https://example.com/api/database/status', {headers:{'oai-authenticated-user-id':'test-user'}});
test('anonymous requests never query the database', async () => {
  let called = false;
  const response = await databaseStatus(new Request('https://example.com/api/database/status'), {prepare(){called=true;}});
  assert.equal(response.status,401); assert.equal(called,false);
});
test('authenticated health check reads without creating tables or records', async () => {
  const statements=[];
  const response = await databaseStatus(signedIn(), {prepare(sql){statements.push(sql);return {first:async()=>({ok:1})};}});
  assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(statements,['SELECT 1 AS ok']);assert.equal((await response.json()).database,'connected');
});
test('binding and query failures return a generic error without internal details', async () => {
  for(const database of [undefined,{prepare(){throw new Error('private diagnostic');}}]){
    const response=await databaseStatus(signedIn(),database);
    assert.equal(response.status,503);assert.deepEqual(await response.json(),{status:'unavailable'});
  }
});
