import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');

const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('Dirty Dozen #1 & #2: Privilege escalation & self-unban blocked on /users/{uid}', () => {
  assert.match(rulesText, /incoming\(\)\.role == 'user'/);
  assert.match(rulesText, /incoming\(\)\.disabled == false/);
  assert.match(rulesText, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(rulesText, /incoming\(\)\.disabled == existing\(\)\.disabled/);
});

test('Dirty Dozen #3: Strict keys & hasOnly guard against shadow/ghost fields', () => {
  assert.match(rulesText, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
});

test('Dirty Dozen #4 & #5: Cross-user isolation & Master Gate on messages', () => {
  assert.match(rulesText, /isOwner\(uid\) \|\| isAdmin\(\)/);
  assert.match(
    rulesText,
    /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(uid\)\/conversations\/\$\(convId\)\)/
  );
});

test('Dirty Dozen #6 & #7: Admin allowlist locked & bootstrapped admin enforces email_verified == true', () => {
  assert.match(rulesText, /request\.auth\.token\.email == 'tl446778@gmail\.com'/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.doesNotMatch(rulesText, /allow delete:[^\n]*incoming\(\)/);
});

test('Dirty Dozen #8: PII isolation & no blanket allow list', () => {
  assert.doesNotMatch(rulesText, /allow (read|list): if isSignedIn\(\);/);
  assert.match(rulesText, /match \/private\/\{docId\}/);
  assert.match(rulesText, /allow list: if isAdmin\(\);/);
});

test('Dirty Dozen #9: Temporal integrity enforces request.time', () => {
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen #10 & #11: Video limits (5s, 480p) & monotonic quotas enforced', () => {
  assert.match(rulesText, /data\.duration == 5/);
  assert.match(rulesText, /data\.resolution == '480p'/);
  assert.match(rulesText, /data\.chatUsed <= 25/);
  assert.match(rulesText, /data\.imageUsed <= 10/);
  assert.match(rulesText, /data\.videoUsed <= 5/);
  assert.match(rulesText, /incoming\(\)\.videoUsed >= existing\(\)\.videoUsed/);
});

test('Dirty Dozen #12: Path variable ID hardening & global catch-all deny present', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /function isValidId\(id\)/);
  assert.match(rulesText, /id\.size\(\) <= 128/);
});
