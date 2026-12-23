/*
 * Paper Music Box: music core
 * ---------------------------------------------------------------
 * Everything here is pure data and logic, with no DOM or audio, so it
 * also loads in Node for testing:  const M = require('./music.js');
 *
 * The paper tape is an array of columns. Each column is one eighth
 * note of time and holds a sorted array of row indices (the punched
 * holes). Row 0 is the lowest note on the comb.
 */
(function (root) {
  'use strict';

  /* ---------- The comb: 22 diatonic notes, C3 to C6 ---------- */

  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  // Semitones above C for each letter of the C major scale.
  const LETTER_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LOW_OCTAVE = 3;
  const HIGH_OCTAVE = 6;

  /** Build the list of notes on the comb, lowest first. */
  function buildComb() {
    const notes = [];
    for (let octave = LOW_OCTAVE; octave <= HIGH_OCTAVE; octave++) {
      for (const letter of LETTERS) {
        if (octave === HIGH_OCTAVE && letter !== 'C') {
          break; // the comb stops at C6
        }
        const midi = 12 * (octave + 1) + LETTER_SEMITONES[letter];
        notes.push({
          name: letter + octave,
          letter: letter,
          octave: octave,
          midi: midi,
          freq: 440 * Math.pow(2, (midi - 69) / 12)
        });
      }
    }
    return notes;
  }

  const COMB = buildComb();
  const ROWS = COMB.length; // 22

  /** Row index for a note name like "E5". Throws on an unknown name. */
  function rowOf(name) {
    for (let i = 0; i < COMB.length; i++) {
      if (COMB[i].name === name) {
        return i;
      }
    }
    throw new Error('Note "' + name + '" is not on the comb (C3 to C6, no sharps or flats).');
  }

  /* ---------- Tapes ---------- */

  /** A blank tape of the given number of columns. */
  function blankTape(length) {
    const tape = [];
    for (let i = 0; i < length; i++) {
      tape.push([]);
    }
    return tape;
  }

  /** Punch a hole (no effect if it is already there). Grows the tape if needed. */
  function punch(tape, col, row) {
    if (row < 0 || row >= ROWS) {
      throw new Error('Row ' + row + ' is outside the comb.');
    }
    while (tape.length <= col) {
      tape.push([]);
    }
    const column = tape[col];
    if (column.indexOf(row) === -1) {
      column.push(row);
      column.sort(function (a, b) { return a - b; });
    }
  }

  /** Remove a hole if it is there. */
  function unpunch(tape, col, row) {
    if (col < 0 || col >= tape.length) {
      return;
    }
    const index = tape[col].indexOf(row);
    if (index !== -1) {
      tape[col].splice(index, 1);
    }
  }

  function hasHole(tape, col, row) {
    return col >= 0 && col < tape.length && tape[col].indexOf(row) !== -1;
  }

  /* ---------- Writing tunes as text ---------- */

  /*
   * Chord voicings for the bass. Each chord puts its first note on the
   * downbeat of its span and its second note halfway through.
   * D and E stand in for D7 and E7 (the comb has no sharps).
   */
  const CHORDS = {
    C: ['C3', 'G3'],
    F: ['F3', 'C4'],
    G: ['G3', 'D3'],
    Dm: ['D3', 'A3'],
    D: ['D3', 'A3'],
    Am: ['A3', 'E3'],
    Em: ['E3', 'B3'],
    E: ['E3', 'B3']
  };

  /**
   * Turn a tune description into a tape.
   *
   * tune.bars is a list of { melody, chords }:
   *   melody: "E5:2 E5:2 E5:4", note:length pairs in eighth notes, "-" for a rest.
   *   chords: ["C", "G"], spread evenly across the bar.
   * tune.pickup (optional) is a melody string played before bar 1.
   */
  function tapeFromTune(tune) {
    const tape = [];
    let cursor = 0;

    function placeMelody(text) {
      const tokens = text.trim().split(/\s+/);
      let length = 0;
      for (const token of tokens) {
        const parts = token.split(':');
        if (parts.length !== 2) {
          throw new Error('Bad melody token "' + token + '" in ' + tune.title + '.');
        }
        const duration = Number(parts[1]);
        if (!Number.isInteger(duration) || duration < 1) {
          throw new Error('Bad duration in "' + token + '" in ' + tune.title + '.');
        }
        if (parts[0] !== '-') {
          punch(tape, cursor + length, rowOf(parts[0]));
        }
        length += duration;
      }
      return length;
    }

    if (tune.pickup) {
      cursor += placeMelody(tune.pickup);
    }

    tune.bars.forEach(function (bar, barIndex) {
      const barLength = placeMelody(bar.melody);
      if (barLength !== tune.barLength) {
        throw new Error(tune.title + ', bar ' + (barIndex + 1) + ' is ' + barLength +
          ' eighths long, expected ' + tune.barLength + '.');
      }
      const chords = bar.chords || [];
      const span = barLength / Math.max(chords.length, 1);
      chords.forEach(function (chordName, chordIndex) {
        const voicing = CHORDS[chordName];
        if (!voicing) {
          throw new Error('Unknown chord "' + chordName + '" in ' + tune.title + '.');
        }
        const start = cursor + Math.round(chordIndex * span);
        punch(tape, start, rowOf(voicing[0]));
        punch(tape, start + Math.round(span / 2), rowOf(voicing[1]));
      });
      cursor += barLength;
    });

    // Leave a little blank tape at the end so the last note can ring.
    while (tape.length < cursor + 4) {
      tape.push([]);
    }
    return tape;
  }

  /* ---------- Public-domain tunes, arranged in C major ---------- */

  const TUNES = [
    {
      id: 'jingle',
      title: 'Jingle Bells',
      credit: 'James Lord Pierpont, 1857',
      tempo: 132,
      barLength: 8,
      bars: [
        { melody: 'E5:2 E5:2 E5:4', chords: ['C'] },
        { melody: 'E5:2 E5:2 E5:4', chords: ['C'] },
        { melody: 'E5:2 G5:2 C5:3 D5:1', chords: ['C'] },
        { melody: 'E5:8', chords: ['C'] },
        { melody: 'F5:2 F5:2 F5:3 F5:1', chords: ['F'] },
        { melody: 'F5:2 E5:2 E5:2 E5:1 E5:1', chords: ['C'] },
        { melody: 'E5:2 D5:2 D5:2 E5:2', chords: ['D'] },
        { melody: 'D5:4 G5:4', chords: ['G'] },
        { melody: 'E5:2 E5:2 E5:4', chords: ['C'] },
        { melody: 'E5:2 E5:2 E5:4', chords: ['C'] },
        { melody: 'E5:2 G5:2 C5:3 D5:1', chords: ['C'] },
        { melody: 'E5:8', chords: ['C'] },
        { melody: 'F5:2 F5:2 F5:3 F5:1', chords: ['F'] },
        { melody: 'F5:2 E5:2 E5:2 E5:1 E5:1', chords: ['C'] },
        { melody: 'G5:2 G5:2 F5:2 D5:2', chords: ['G'] },
        { melody: 'C5:8', chords: ['C'] }
      ]
    },
    {
      id: 'silent',
      title: 'Silent Night',
      credit: 'Franz Xaver Gruber, 1818',
      tempo: 150,
      barLength: 12,
      bars: [
        { melody: 'G4:3 A4:1 G4:2 E4:6', chords: ['C', 'C'] },
        { melody: 'G4:3 A4:1 G4:2 E4:6', chords: ['C', 'C'] },
        { melody: 'D5:4 D5:2 B4:6', chords: ['G', 'G'] },
        { melody: 'C5:4 C5:2 G4:6', chords: ['C', 'C'] },
        { melody: 'A4:4 A4:2 C5:3 B4:1 A4:2', chords: ['F', 'F'] },
        { melody: 'G4:3 A4:1 G4:2 E4:6', chords: ['C', 'C'] },
        { melody: 'A4:4 A4:2 C5:3 B4:1 A4:2', chords: ['F', 'F'] },
        { melody: 'G4:3 A4:1 G4:2 E4:6', chords: ['C', 'C'] },
        { melody: 'D5:4 D5:2 F5:3 D5:1 B4:2', chords: ['G', 'G'] },
        { melody: 'C5:6 E5:6', chords: ['C', 'C'] },
        { melody: 'C5:3 G4:1 E4:2 G4:3 F4:1 D4:2', chords: ['C', 'G'] },
        { melody: 'C4:12', chords: ['C', 'C'] }
      ]
    },
    {
      id: 'wish',
      title: 'We Wish You a Merry Christmas',
      credit: 'English traditional',
      tempo: 160,
      barLength: 6,
      pickup: 'G4:2',
      bars: [
        { melody: 'C5:2 C5:1 D5:1 C5:1 B4:1', chords: ['C'] },
        { melody: 'A4:2 A4:2 A4:2', chords: ['F'] },
        { melody: 'D5:2 D5:1 E5:1 D5:1 C5:1', chords: ['D'] },
        { melody: 'B4:2 G4:2 G4:2', chords: ['G'] },
        { melody: 'E5:2 E5:1 F5:1 E5:1 D5:1', chords: ['E'] },
        { melody: 'C5:2 A4:2 G4:1 G4:1', chords: ['Am'] },
        { melody: 'A4:2 D5:2 B4:2', chords: ['G'] },
        { melody: 'C5:6', chords: ['C'] }
      ]
    },
    {
      id: 'joy',
      title: 'Ode to Joy',
      credit: 'Ludwig van Beethoven, 1824',
      tempo: 120,
      barLength: 8,
      bars: [
        { melody: 'E5:2 E5:2 F5:2 G5:2', chords: ['C'] },
        { melody: 'G5:2 F5:2 E5:2 D5:2', chords: ['G'] },
        { melody: 'C5:2 C5:2 D5:2 E5:2', chords: ['C'] },
        { melody: 'E5:3 D5:1 D5:4', chords: ['G'] },
        { melody: 'E5:2 E5:2 F5:2 G5:2', chords: ['C'] },
        { melody: 'G5:2 F5:2 E5:2 D5:2', chords: ['G'] },
        { melody: 'C5:2 C5:2 D5:2 E5:2', chords: ['C'] },
        { melody: 'D5:3 C5:1 C5:4', chords: ['G', 'C'] },
        { melody: 'D5:2 D5:2 E5:2 C5:2', chords: ['G'] },
        { melody: 'D5:2 E5:1 F5:1 E5:2 C5:2', chords: ['C'] },
        { melody: 'D5:2 E5:1 F5:1 E5:2 D5:2', chords: ['G'] },
        { melody: 'C5:2 D5:2 G4:4', chords: ['G'] },
        { melody: 'E5:2 E5:2 F5:2 G5:2', chords: ['C'] },
        { melody: 'G5:2 F5:2 E5:2 D5:2', chords: ['G'] },
        { melody: 'C5:2 C5:2 D5:2 E5:2', chords: ['C'] },
        { melody: 'D5:3 C5:1 C5:4', chords: ['G', 'C'] }
      ]
    }
  ];

  /* ---------- Seeded random numbers (mulberry32) ---------- */

  function makeRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(random, list) {
    return list[Math.floor(random() * list.length)];
  }

  /* ---------- The composer ---------- */

  /*
   * Writes a short original tune: 16 bars in four phrases (A A' B A),
   * over a four-chord progression. Strong beats land on chord tones;
   * the notes between them move mostly by step. Phrase 1 ends on the
   * dominant (a question) and the last phrase ends on the tonic (an answer).
   */

  // Chord tones, as letters, for each chord the composer uses.
  const CHORD_TONES = {
    C: ['C', 'E', 'G'],
    F: ['F', 'A', 'C'],
    G: ['G', 'B', 'D'],
    Am: ['A', 'C', 'E'],
    Dm: ['D', 'F', 'A'],
    Em: ['E', 'G', 'B']
  };

  const PROGRESSIONS = [
    ['C', 'Am', 'F', 'G'],
    ['C', 'F', 'G', 'C'],
    ['Am', 'F', 'C', 'G'],
    ['C', 'G', 'Am', 'F'],
    ['C', 'Em', 'F', 'G'],
    ['F', 'G', 'Em', 'Am']
  ];

  // Rhythms for one bar, as eighth-note lengths. 4/4 bars sum to 8, 3/4 to 6.
  const RHYTHMS = {
    8: [
      [2, 2, 2, 2],
      [2, 2, 4],
      [3, 1, 2, 2],
      [1, 1, 2, 2, 2],
      [2, 1, 1, 2, 2],
      [4, 2, 2],
      [2, 2, 1, 1, 2]
    ],
    6: [
      [2, 2, 2],
      [3, 1, 2],
      [2, 1, 1, 2],
      [4, 2],
      [1, 1, 2, 2]
    ]
  };
  const CADENCE_RHYTHM = { 8: [2, 2, 4], 6: [2, 4] };
  const FINAL_RHYTHM = { 8: [8], 6: [6] };

  // The melody stays between these rows (G4 to A5).
  const MELODY_LOW = rowOf('G4');
  const MELODY_HIGH = rowOf('A5');

  /** Rows in the melody range whose letter is one of `letters`. */
  function rowsWithLetters(letters) {
    const rows = [];
    for (let row = MELODY_LOW; row <= MELODY_HIGH; row++) {
      if (letters.indexOf(COMB[row].letter) !== -1) {
        rows.push(row);
      }
    }
    return rows;
  }

  /** The row in `candidates` closest to `from`, with a random tie-break. */
  function nearest(random, candidates, from, allowSame) {
    let best = [];
    let bestDistance = Infinity;
    for (const row of candidates) {
      const distance = Math.abs(row - from);
      if (distance === 0 && !allowSame) {
        continue; // prefer moving over repeating
      }
      if (distance < bestDistance) {
        bestDistance = distance;
        best = [row];
      } else if (distance === bestDistance) {
        best.push(row);
      }
    }
    if (best.length === 0) {
      return from;
    }
    return pick(random, best);
  }

  function clampMelody(row) {
    return Math.max(MELODY_LOW, Math.min(MELODY_HIGH, row));
  }

  /** Write one bar of melody. Returns [{ row, length }] and the last row. */
  function composeBar(random, chord, rhythm, startRow, endLetters) {
    const tones = rowsWithLetters(CHORD_TONES[chord]);
    const notes = [];
    let row = startRow;
    let position = 0;

    rhythm.forEach(function (length, index) {
      const isLast = index === rhythm.length - 1;
      const onBeat = position % 2 === 0;

      if (isLast && endLetters) {
        row = nearest(random, rowsWithLetters(endLetters), row, true);
      } else if (index === 0 || (onBeat && random() < 0.7)) {
        // Strong beat: move to a nearby chord tone, sometimes leaping.
        if (random() < 0.15) {
          const leap = pick(random, tones);
          row = leap;
        } else {
          row = nearest(random, tones, row);
        }
      } else {
        // Passing note: a step up or down, leaning toward the middle.
        const middle = (MELODY_LOW + MELODY_HIGH) / 2;
        const upChance = row < middle ? 0.65 : 0.35;
        row = clampMelody(row + (random() < upChance ? 1 : -1));
      }

      notes.push({ row: row, length: length });
      position += length;
    });

    return { notes: notes, lastRow: row };
  }

  /**
   * Compose an original tune from a seed. The same seed always gives
   * the same tune, which is what makes tunes shareable by link.
   */
  function compose(seed) {
    const random = makeRandom(seed);
    const barLength = random() < 0.7 ? 8 : 6;
    const progression = pick(random, PROGRESSIONS);
    const bridge = pick(random, PROGRESSIONS);
    const tempo = barLength === 8 ? 108 + Math.floor(random() * 30) : 132 + Math.floor(random() * 30);

    function phrase(chords, startRow, ending) {
      const bars = [];
      let row = startRow;
      chords.forEach(function (chord, index) {
        let rhythm = pick(random, RHYTHMS[barLength]);
        let endLetters = null;
        if (index === chords.length - 1) {
          if (ending === 'half') {
            rhythm = CADENCE_RHYTHM[barLength];
            endLetters = ['G', 'B', 'D'];
          } else if (ending === 'final') {
            rhythm = FINAL_RHYTHM[barLength];
            endLetters = ['C'];
          }
        }
        const bar = composeBar(random, chord, rhythm, row, endLetters);
        bars.push({ chord: chord, notes: bar.notes });
        row = bar.lastRow;
      });
      return { bars: bars, lastRow: row };
    }

    const startRow = pick(random, rowsWithLetters(['C', 'E', 'G']));
    // Phrase A ends on a question; it closes on G so the chord under it is G.
    const aChords = progression.slice(0, 3).concat(['G']);
    const phraseA = phrase(aChords, startRow, 'half');
    // A' repeats A's first two bars, then answers it.
    const aPrimeTail = phrase(progression.slice(2, 3).concat(['C']), phraseA.bars[1].notes.slice(-1)[0].row, 'final');
    const phraseAPrime = phraseA.bars.slice(0, 2).concat(aPrimeTail.bars);
    const phraseB = phrase(bridge.slice(0, 3).concat(['G']), aPrimeTail.lastRow, 'half');
    const finalTail = phrase(progression.slice(2, 3).concat(['C']), phraseA.bars[1].notes.slice(-1)[0].row, 'final');
    const phraseLast = phraseA.bars.slice(0, 2).concat(finalTail.bars);

    const allBars = phraseA.bars.concat(phraseAPrime, phraseB.bars, phraseLast);

    // Convert to the same shape as the hand-written tunes.
    const bars = allBars.map(function (bar) {
      const melody = bar.notes.map(function (note) {
        return COMB[note.row].name + ':' + note.length;
      }).join(' ');
      return { melody: melody, chords: [bar.chord] };
    });

    return {
      id: 'composed',
      title: 'Tune No. ' + seed,
      credit: 'Composed by the music box',
      tempo: tempo,
      barLength: barLength,
      bars: bars
    };
  }

  /* ---------- Sharing tapes in a link ---------- */

  /*
   * Each column becomes a base-36 number whose bits are its holes,
   * and columns are joined with dots. Empty columns are empty strings,
   * so a rest costs one character.
   */
  function encodeTape(tape) {
    return tape.map(function (column) {
      let bits = 0;
      for (const row of column) {
        bits += Math.pow(2, row);
      }
      return bits === 0 ? '' : bits.toString(36);
    }).join('.');
  }

  function decodeTape(text) {
    if (typeof text !== 'string' || text.length === 0) {
      throw new Error('There is no tape in this link.');
    }
    const parts = text.split('.');
    if (parts.length > 4000) {
      throw new Error('That tape is too long.');
    }
    return parts.map(function (part, index) {
      if (part === '') {
        return [];
      }
      if (!/^[0-9a-z]+$/.test(part)) {
        throw new Error('Column ' + (index + 1) + ' of the shared tape is damaged.');
      }
      let bits = parseInt(part, 36);
      if (!Number.isFinite(bits) || bits >= Math.pow(2, ROWS)) {
        throw new Error('Column ' + (index + 1) + ' of the shared tape is damaged.');
      }
      const column = [];
      for (let row = 0; row < ROWS; row++) {
        if (bits % 2 === 1) {
          column.push(row);
        }
        bits = Math.floor(bits / 2);
      }
      return column;
    });
  }

  const api = {
    COMB: COMB,
    ROWS: ROWS,
    TUNES: TUNES,
    rowOf: rowOf,
    blankTape: blankTape,
    punch: punch,
    unpunch: unpunch,
    hasHole: hasHole,
    tapeFromTune: tapeFromTune,
    compose: compose,
    makeRandom: makeRandom,
    encodeTape: encodeTape,
    decodeTape: decodeTape
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.MusicBox = api;
  }
})(typeof window !== 'undefined' ? window : this);
