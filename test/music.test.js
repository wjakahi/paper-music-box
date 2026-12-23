// Run with: node test/music.test.js
const assert = require('assert');
const M = require('../music.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}

test('comb has 22 notes from C3 to C6', () => {
  assert.strictEqual(M.ROWS, 22);
  assert.strictEqual(M.COMB[0].name, 'C3');
  assert.strictEqual(M.COMB[21].name, 'C6');
  assert.ok(Math.abs(M.COMB[M.rowOf('A4')].freq - 440) < 1e-9);
});

test('every built-in tune builds with correct bar lengths', () => {
  for (const tune of M.TUNES) {
    const tape = M.tapeFromTune(tune);
    assert.ok(tape.length > 40, tune.title + ' too short');
    const holes = tape.reduce((n, c) => n + c.length, 0);
    assert.ok(holes > 30, tune.title + ' has few holes');
  }
});

test('jingle bells starts E5 + C3 bass', () => {
  const tape = M.tapeFromTune(M.TUNES[0]);
  assert.deepStrictEqual(tape[0], [M.rowOf('C3'), M.rowOf('E5')]);
});

test('encode/decode round-trips every tune', () => {
  for (const tune of M.TUNES) {
    const tape = M.tapeFromTune(tune);
    assert.deepStrictEqual(M.decodeTape(M.encodeTape(tape)), tape);
  }
});

test('decode rejects damaged input', () => {
  assert.throws(() => M.decodeTape(''));
  assert.throws(() => M.decodeTape('zz!'));
  assert.throws(() => M.decodeTape('zzzzzzzz'));
});

test('punch/unpunch keep columns sorted and grow the tape', () => {
  const tape = M.blankTape(2);
  M.punch(tape, 5, 10); M.punch(tape, 5, 3); M.punch(tape, 5, 10);
  assert.strictEqual(tape.length, 6);
  assert.deepStrictEqual(tape[5], [3, 10]);
  M.unpunch(tape, 5, 3);
  assert.deepStrictEqual(tape[5], [10]);
  assert.throws(() => M.punch(tape, 0, 22));
});

test('composer is deterministic, valid, and ends on C', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const a = M.compose(seed);
    const b = M.compose(seed);
    assert.deepStrictEqual(a, b);
    assert.strictEqual(a.bars.length, 16);
    M.tapeFromTune(a); // throws if any bar has the wrong length
    const last = a.bars[15].melody.split(' ').pop();
    assert.ok(/^C\d:/.test(last), 'seed ' + seed + ' ends on ' + last);
    const firstHalf = a.bars[3].melody.split(' ').pop();
    assert.ok(/^[GBD]\d:/.test(firstHalf), 'seed ' + seed + ' half cadence ' + firstHalf);
  }
});

test('composed melodies mostly move by small intervals', () => {
  let steps = 0, leaps = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rows = [];
    M.compose(seed).bars.forEach(b => b.melody.split(' ').forEach(t => rows.push(M.rowOf(t.split(':')[0]))));
    for (let i = 1; i < rows.length; i++) {
      const d = Math.abs(rows[i] - rows[i - 1]);
      if (d <= 2) steps++; else leaps++;
    }
  }
  console.log('     steps', steps, 'leaps', leaps);
  assert.ok(steps > leaps * 2);
});

console.log(passed + ' passed');
