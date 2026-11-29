# Recovery UX specification

| Surface | State and message | Primary action | Secondary action | Preserve |
| --- | --- | --- | --- | --- |
| Create / form-error | Check your notes. Enter 10 to 2,500 characters. | Edit notes | Try Sample Preview | Draft and controls |
| Create / form-error | Requests are busy. Wait for the displayed cooldown. | Retry when ready | Edit notes | Draft and controls |
| Create / form-error | We couldn’t write the discussion. Your notes are still here. | Try again | Edit notes | Draft and controls |
| Preparation | A voice request timed out. Completed voices are saved. | Retry failed turns | Cancel and edit | Draft, episode and valid clips until cancellation |
| Preparation | Live voices are unavailable in this environment. | Open Sample Preview | Cancel and edit | Draft, episode and valid clips while in recovery |
| Preparation | Voices have reached a temporary limit. | Retry when ready | Download transcript if ready | Episode and valid clips |
| Player / player-boundary | The next turns need audio before playback can continue. | Retry failed turns | Download transcript | Episode, clips and exact playback position |
| Player | Your browser needs a tap to start playback. | Play | Open transcript | Episode, clips and playback position |
| Player or session | Download didn’t start. Your episode is still available. | Retry download | Open transcript | Episode and clips |
| Session | This episode is no longer in this tab. | View session episodes | Create an episode | Remaining session entries |
| Any task screen | You’re offline. Your work in this tab is still here. | Retry after reconnect | Open Sample Preview | Draft and retained assets |
| Full page | This page isn’t available. | Return home | — | In-memory state when reachable |
| Full page | Kuro couldn’t load this screen. | Return home | Copy support code if present | Avoid claiming draft recovery after a fatal reload |

Sample Preview uses timed captions and makes zero hosted voice calls. A live episode remains paused until verified audio is ready. Switching to the sample is a deliberate choice. Restoring from a cold refresh requires starting a new session.

Use polite announcements for waiting, reconnection, and recovery. Use a single alert for a blocking state and focus its heading after a user-triggered screen transition. Avoid announcing every second of a cooldown. Keep actions keyboard-accessible with visible focus, label controls in text, and honor reduced-motion preferences. Support codes must be opaque and optional. Provider details, identifiers, keys and study text stay out of error copy.
