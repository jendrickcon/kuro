import {
  EpisodeSchema,
  type CreateEpisodeRequest,
  type DialogueSegment,
  type Episode,
} from "@contracts/episode.schema";
import { resolveActiveHostNames } from "@contracts/episode.schema";
import { sourceTermsFor, validateEpisodeQuality } from "@/lib/episode/quality-validator";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";

const TARGET_SEGMENTS_BY_LENGTH = {
  quick: 9,
  detailed: 13,
  deep: 24,
} as const;

function alignMockSegmentsToLength(
  base: Episode,
  targetLength: CreateEpisodeRequest["length"],
): DialogueSegment[] {
  if (base.length === targetLength) {
    return base.segments;
  }

  const targetCount = TARGET_SEGMENTS_BY_LENGTH[targetLength];
  const segments: DialogueSegment[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    const template = base.segments[i % base.segments.length];
    const isExtended = i >= base.segments.length;
    segments.push({
      ...template,
      id: `seg_${String(i + 1).padStart(2, "0")}`,
      order: i,
      visualCue: isExtended ? { type: "none" } : template.visualCue,
    });
  }
  return segments;
}

/**
 * Builds a schema-valid mock episode for WP-004 without calling external AI or TTS.
 * Supports all 3 EpisodeLength options (`quick`, `detailed`, `deep`) while preserving
 * exact baseline fixture segments when lengths match.
 */
export function createMockEpisode(request: CreateEpisodeRequest): Episode {
  const base = getFixtureByHostCount(request.hostCount);
  const names = resolveActiveHostNames(request.hostNames, request.hostCount);
  const sourceTerms = sourceTermsFor(request).filter((term) => term.length <= 48).slice(0, 4);
  const focus = sourceTerms.slice(0, 2).join(" and ") || "the central idea";
  const details = sourceTerms.slice(2).join(" and ");
  const part = request.modulePart;
  const takeaway = part && part.part < part.total
    ? "With that foundation in place, Part " + (part.part + 1) + " moves into the next section of your notes."
    : "To explain " + focus + ", connect the evidence to the original question and test your answer against a new example.";
  const connections = [
    "Which detail in the question actually decides the outcome, and which can we safely set aside?",
    "First, put the evidence for this idea in order so that the next step follows from the last.",
    "I would start by looking at " + focus + ". What would count as evidence for that connection?",
    details ? "Look at " + details + " in this section. What do those terms tell us about the question?"
      : "The example gives us something concrete to compare with our first prediction about the problem.",
    "What if we change just one detail and leave everything else exactly as it was?",
    "Consider the simplest version of the problem before trying to account for every detail at once.",
    "A good explanation tells us why the answer works even when the wording of the question changes.",
    "Imagine a classmate who picked another answer. Which part of our reasoning would they challenge first?",
    "The clue is whether we can point to a specific reason for each step in our answer.",
    "I can follow the explanation so far, but would the same reasoning work in a different setting?",
    "A comparison is useful only when we know which differences matter to the original question.",
    "Try drawing a line from each observation to the part of the explanation that depends on it.",
    "How would you tell whether two things are actually linked or simply happen to appear together?",
    "One trap is to assume that a familiar example tells us what will happen in every case.",
    "Wait, could the same evidence support a different conclusion if we changed the starting conditions?",
    "Look closely at the point where the two explanations make different predictions about the same situation.",
    "If the evidence leaves room for both answers, we need to be honest about what remains uncertain.",
    "What detail would you look for first if you had to decide between those two possibilities?",
    "It helps to separate what the question actually tells us from what we bring to it ourselves.",
    "We can test our reasoning by taking away an assumption and checking which steps still hold up.",
    "That brings us back to " + focus + ". Which observation gives the strongest support for our answer?",
    "For " + focus + ", the best explanation is one we can defend with evidence even when the example changes.",
  ];
  const examples = [
    "Try explaining the first step to a classmate before checking your notes.",
    "Ask how the result changes when one assumption no longer holds.",
    "A real example gives us a way to check that explanation.",
    "Compare two cases and identify which detail changes the outcome.",
    "Write down a prediction and revisit it after testing the rule.",
    "Notice where the common shortcut fails and explain the difference.",
    "Check the evidence against a different situation you have seen.",
    "Which observation would make you reconsider your original answer?",
    "Separate what we measured from what we guessed about the cause.",
    "Imagine a student trying the same method with fewer resources.",
    "Notice how reversing the order can hide an important link.",
    "Draw a diagram and label the change at each stage.",
    "Now summarize the connection in one sentence without technical terms.",
    "Look for a second example that reaches the same conclusion.",
    "Can we identify a case where both explanations seem plausible?",
    "Testing that possibility requires a comparison under similar conditions.",
    "A missing detail could affect the decision more than expected.",
    "Start with the simplest case and gradually add new constraints.",
    "Think about who benefits and which tradeoffs they might accept.",
    "Distinguish a reliable pattern from a coincidence in one observation.",
    "Compare your explanation with the original question we set out to answer.",
    "One useful exercise is to defend the opposite point of view.",
    "Teaching someone else can expose a gap in our reasoning.",
    "Keep a short record of what changed your mind today.",
  ];
  const alignedSegments = alignMockSegmentsToLength(base, request.length).map((segment, i) => {
    const hostIndex = i % request.hostCount;
    const ordered = i === 0
      ? "What makes " + focus + " easier to explain when you have to apply it to an unfamiliar problem?"
      : i === TARGET_SEGMENTS_BY_LENGTH[request.length] - 1
        ? takeaway
        : connections[i - 1];
    const expanded = request.length === "deep" && i < TARGET_SEGMENTS_BY_LENGTH.deep - 1 ? ordered + " " + examples[i] : ordered;
    const text = request.tone === "playful" ? expanded.replace("Consider", "Picture").replace("Wait,", "Plot twist,") : expanded;
    const callout = i === 2 ? ` ${names[hostIndex === 0 ? "leo" : "maya"]}, does that connect the pieces?` : "";
    const emotion = (["explaining", "curious", "reacting", "neutral"] as const)[i % 4];
    return { ...segment, emotion, speakerId: ["host_maya", "host_leo", "host_sam"][hostIndex], text: `${text}${callout}`.slice(0, 320) };
  });
  const visuals = alignedSegments.map((segment) => segment.visualCue).filter((cue) => cue && cue.type !== "none");
  if (request.length === "deep" && visuals.length >= 3) {
    const last = alignedSegments.findLast((segment) => segment.visualCue?.type !== "none" && segment.visualCue);
    if (last) {
      alignedSegments[18].visualCue = last.visualCue;
      last.visualCue = { type: "none" };
    }
  }
  const episode = EpisodeSchema.parse({
    ...base,
    topic: request.input,
    title: part ? ("Study notes on " + focus).slice(0, 80) : base.title,
    tone: request.tone,
    length: request.length,
    hosts: base.hosts.map((host, index) => ({
      ...host,
      id: ["host_maya", "host_leo", "host_sam"][index],
      name: names[index === 0 ? "maya" : index === 1 ? "leo" : "sam"],
      voiceId: ["kuromate_maya_v1", "kuromate_leo_v1", "kuromate_sam_v1"][index],
      avatarId: host.avatarId,
    })),
    segments: alignedSegments,
    status: "mock",
    createdAt: new Date().toISOString(),
  });
  const quality = validateEpisodeQuality(episode, request);
  if (quality.issues.length) throw new Error("Mock episode failed deterministic quality validation: " + quality.issues.map((issue) => issue.code).join(", "));
  return episode;
}
