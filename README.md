# Paper Music Box

A paper-tape music box in the browser. Punch holes in a scrolling paper strip and turn the crank. A synthesized steel comb plays whatever passes under it.

**Try it:** https://wjakahi.github.io/paper-music-box/

## What it does

- **Punch and patch:** click the paper to punch a hole and click a hole to patch it. Drag to punch a run of notes. Each row is one note from C3 to C6, diatonic only, like a real 22-note box.
- **Turn the crank:** drag the crank clockwise to play at your own speed, or press Play (or Space) for a steady tempo. Loop and tempo controls are included.
- **Tapes:** Jingle Bells, Silent Night, We Wish You a Merry Christmas and Ode to Joy, all public domain and arranged with a simple bass line.
- **Compose a tune:** writes an original 16-bar melody (A A′ B A) over a four-chord progression. Strong beats land on chord tones, the notes between move mostly by step, the first phrase ends on the dominant and the last ends on the tonic.
- **Share:** "Copy link to this tape" puts the whole tape in the link (about 400 characters for a full tune). Your current tape is also saved in the browser.

## How the sound works

There are no samples. Each pluck is a few sine partials at the inharmonic ratios of a small steel bar (1, 2.0, 5.4, 10.9), each decaying at its own rate, plus a short filtered-noise tick for the pin catching the tine. Low tines ring longer than high ones. A tine that is plucked again while it is still ringing is damped first, as on a real comb. A gentle body filter and a synthesized room reverb finish the sound. Notes are scheduled ahead on the Web Audio clock, so timing holds steady even when the screen stutters.

## Run locally

No build step and no dependencies. Keep `index.html` and `music.js` in the same folder and open `index.html`.

## Files

- `index.html`: the page, its styles, drawing, audio and controls
- `music.js`: the music core (comb, tune arrangements, composer, link encoding). It also loads in Node.
- `test/music.test.js`: run with `node test/music.test.js`
