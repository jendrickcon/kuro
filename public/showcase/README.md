# Optional Meet Kuro voices

The default version uses timed captions and synthesized effects. The owner can add recorded dialogue with Node 24 and the project's existing server-side TTS keys in `.env.local` at the repository root. This is a manual command. It can spend quota for 22 turns and provider retries. Never run it in CI.

```sh
node --env-file=.env.local scripts/bake-meet-kuro-audio.mjs --confirm-paid-tts
```

The script uses the current episode script, Kuro's approved voice identities and server adapter, then stitches the results into `public/showcase/meet-kuro.wav`. The companion `meet-kuro-timing.json` contains `boundariesMs`, an array starting at zero with one additional elapsed millisecond value per turn. Review both outputs together before publishing. A failed provider call stops the bake. Keys must stay outside this public folder.

A manually prepared `meet-kuro.mp3` also works. WAV takes priority. Without timing data the recording must match the built-in 68-second timeline. Restart development or rebuild production after adding or replacing assets. Check all three voices, seek and replay in Episodes. If the recording is missing or unusable, the timed showcase remains available without provider calls. Reduced motion silences effects. The player mute control covers effects and voices.
