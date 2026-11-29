"use strict";

const states = {
  invalid: ["Create", "Your notes need more detail", "Enter 10 to 2,500 characters.", "Draft kept", "Edit notes", "Try Sample Preview"],
  scriptLimit: ["Create", "Too many script requests", "Wait for the cooldown, then retry with your saved notes.", "Draft kept", "Retry", "Edit notes"],
  scriptUnavailable: ["Create", "Discussion generation is unavailable", "Try again in a moment or return to your notes.", "Draft kept", "Try again", "Edit notes"],
  ttsLimit: ["Preparation", "Voices are cooling down", "The completed voices are still ready.", "Episode and verified clips kept", "Retry failed turns", "Download transcript"],
  timeout: ["Preparation", "A voice request timed out", "Only the turns that failed need another request.", "Episode and verified clips kept", "Retry failed turns", "Edit notes"],
  partial: ["Player", "Waiting for the next voices", "Playback stays at the batch boundary until every next turn has audio.", "Episode, verified clips and position kept", "Retry failed turns", "Download transcript"],
  sample: ["Sample Preview", "Follow along with timed captions", "This built-in episode runs without hosted voices.", "Your draft stays in this tab", "Play sample captions", "Edit notes"],
  missing: ["Preparation", "Live voices aren’t configured here", "Try the sample or return to your notes.", "Draft and episode kept", "Try Sample Preview", "Edit notes"],
  offline: ["Preparation", "You’re offline", "Reconnect to retry. The draft stays available in this tab.", "Draft and verified clips kept", "Simulate reconnect", "Try Sample Preview"],
  autoplay: ["Player", "Tap to start playback", "Your browser paused automatic playback.", "Verified audio and position kept", "Play", "Download transcript"],
  download: ["Session episodes", "Download didn’t start", "The transcript is still available in this tab.", "Episode kept", "Retry download", "Edit notes"],
  stale: ["Session episodes", "This episode is no longer in this tab", "Return to your notes to create another episode.", "Draft kept when available", "Edit notes", "Try Sample Preview"],
  fatal: ["500", "Kuro couldn’t load this screen", "Return home to choose another action.", "Recovery depends on this tab remaining open", "Return home", ""],
  missingPage: ["404", "This page isn’t available", "Return home to continue using Kuro.", "Draft kept when this tab stays open", "Return home", ""],
  recovered: ["Recovery", "Ready to continue", "Your draft is still available in this prototype.", "Draft kept", "Edit notes", "Try Sample Preview"]
};

const byId = (id) => document.getElementById(id);
const selector = byId("state");
const primary = byId("primary");
const secondary = byId("secondary");
const announcement = byId("announcement");
const countdown = byId("countdown");
const sampleCaptions = [
  "Maya: Spaced repetition means reviewing a topic at increasing intervals.",
  "Leo: So I could review today, tomorrow, and again later this week?",
  "Maya: Exactly. Give yourself time to forget a little, then practice recalling it."
];
let stateTimer;

for (const [key, state] of Object.entries(states)) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = state[1];
  selector.append(option);
}

function render(key, focus = false) {
  clearTimeout(stateTimer);
  countdown.hidden = true;
  selector.value = key;
  const [surface, title, description, assets, action, alternative] = states[key];
  for (const [id, value] of Object.entries({ surface, title, description, assets })) {
    byId(id).textContent = value;
  }
  primary.textContent = action;
  primary.disabled = key === "ttsLimit" || key === "scriptLimit";
  secondary.textContent = alternative;
  secondary.hidden = !alternative;
  announcement.textContent = primary.disabled ? "Retry available in 3 seconds in this demo." : "";
  if (primary.disabled) showCooldown(3);
  if (focus) byId("title").focus();
}

function showCooldown(seconds) {
  countdown.hidden = seconds === 0;
  countdown.textContent = "Retry in " + seconds + "s";
  if (seconds === 0) {
    primary.disabled = false;
    announcement.textContent = "You can retry now.";
    return;
  }
  stateTimer = setTimeout(() => showCooldown(seconds - 1), 1000);
}

function playSampleCaption(index) {
  if (index === sampleCaptions.length) {
    primary.disabled = false;
    announcement.textContent = "Sample Preview complete.";
    return;
  }
  primary.disabled = true;
  announcement.textContent = sampleCaptions[index];
  stateTimer = setTimeout(() => playSampleCaption(index + 1), 2800);
}

function downloadTranscript() {
  const blob = new Blob(["Kuro recovery demo transcript\n\n" + byId("notes").value], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "kuro-recovery-demo.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announcement.textContent = "Transcript download requested.";
}

function recover(action) {
  if (action === "Edit notes") {
    if (selector.value === "sample") render("sample");
    byId("notes").focus();
  } else if (action === "Try Sample Preview") {
    render("sample", true);
  } else if (action === "Play sample captions") {
    playSampleCaption(0);
  } else if (action === "Download transcript" || action === "Retry download") {
    downloadTranscript();
  } else {
    render("recovered", true);
    announcement.textContent = "Simulated recovery complete.";
  }
}

selector.addEventListener("change", () => render(selector.value));
primary.addEventListener("click", () => recover(primary.textContent));
secondary.addEventListener("click", () => recover(secondary.textContent));
render("invalid");
