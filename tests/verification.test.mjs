import test from 'node:test';
import assert from 'node:assert/strict';
import {verificationLabel,verificationTime} from '../site/src/verification.mjs';
test('verification requires a recent successful check and a confirmed latest result',()=>{
 const now=Date.parse('2026-12-26T12:00:00Z');
 const x={lastVerifiedAt:'2026-12-26T00:00:00Z',verificationResult:'Confirmed',linkState:'Verified Live ✓'};
 assert.equal(verificationLabel(x,now),'Verified live');
 assert.equal(verificationLabel({...x,verificationResult:'Unconfirmed'},now),'Unconfirmed');
 assert.equal(verificationLabel(x,now+48*3600000),'Unconfirmed');
 assert.equal(verificationLabel({...x,lastVerifiedAt:''},now),'Unconfirmed');
 assert.equal(verificationLabel({...x,linkState:'Expired'},now),'Expired');
 assert.equal(verificationTime({}),'No successful verification recorded');
});

test('applications only inherit a unique matching Scout verification for the exact vacancy', async () => {
 const {applicationVerification} = await import('../site/src/verification.mjs');
 const application = {company:'Example',role:'Director',vacancy:{url:'https://example.com/job'}};
 const match = {masterCompanyKey:'Example',masterRoleKey:'Director',vacancy:{url:'https://example.com/job'},lastVerifiedAt:'2026-12-26T00:00:00Z'};
 assert.equal(applicationVerification(application,[match]),match);
 assert.deepEqual(applicationVerification(application,[match,match]),{});
 assert.deepEqual(applicationVerification({...application,vacancy:{url:'https://example.com/other'}},[match]),{});
 assert.deepEqual(applicationVerification(application,[{...match,masterRoleKey:'Other'}]),{});
});
