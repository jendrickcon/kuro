"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Smartphone } from "lucide-react";
import {
  CreateEpisodeRequestSchema,
  CreateEpisodeResponseSchema,
  EpisodeSchema,
  INPUT_MAX_CHARS,
  INPUT_MIN_CHARS,
  type EpisodeLength,
  type Tone,
} from "@contracts/episode.schema";
import { AppNavigation } from "@/components/kuro/app-navigation";
import { labelPart, useModuleSeries } from "./use-module-series";
import type { ModulePlan } from "@/lib/modules/plan";
import { CreationForm, type CreateWorkspaceMode } from "@/components/kuro/creation-form";
import {
  FloatingKuroIsland,
  type FloatingIslandMode,
} from "@/components/kuro/episodes/floating-kuro-island";
import { RecoverableErrorCard } from "@/components/kuro/form-error";
import { GenerationStatus } from "@/components/kuro/generation-status";
import { HomeScreen } from "@/components/kuro/home-screen";
import { EpisodePlayer } from "@/components/kuro/player/episode-player";
import { SessionEpisodesScreen } from "@/components/kuro/session-episodes-screen";
import { SplashScreen } from "@/components/kuro/splash-screen";
import { InstallAppModal } from "@/components/kuro/pwa/install-app-modal";
import {
  DAILY_EPISODE_LIMIT,
  getDailyGenerationsRemaining,
  isDailyGenerationLimitReached,
  recordDailyGenerationSuccess,
} from "@/lib/experience/daily-generation-limit";
import { useSessionEpisodes } from "@/hooks/use-session-episodes";
import { getFeaturedSampleEpisode, getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  computeHonestWarmupProgress,
  deriveBatchUnifiedLoadingView,
  type BatchLoadingView,
  type ScriptLoadingPhase,
} from "@/lib/episode/unified-loading-state";
import {
  hashToScreen,
  resolveScreenNavigation,
  screenToHash,
  shouldShowMobileBottomNav,
  type KuroNavDestination,
  type KuroScreen,
} from "@/lib/experience/navigation";
import {
  cloneStudioStyleConfig,
  DEFAULT_STUDIO_STYLE_CONFIG,
  validateKuromateDisplayNames,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const MOCK_LOADING_TOTAL_MS = 30_000;

function buildMockLoadingPreviewView(elapsedMs: number, hostCount: 2 | 3): BatchLoadingView {
  const clamped = Math.max(0, Math.min(MOCK_LOADING_TOTAL_MS, elapsedMs));
  const voicesTargetCount = 6;
  if (clamped < 5000) {
    return {
      stage: "generating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 1,
      stepHeading: "Preparing your conversation",
      statusText: "Structuring host turns, clear explanations, and visual cues...",
      fallbackNotice: null,
      voicesReadyCount: 0,
      voicesTargetCount,
      voiceCountText: `Compiling voices: 0/${voicesTargetCount} ready`,
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 1,
      broadcastBeatId: "studio_power_up",
      broadcastBeatLabel: "Studio lights activate",
      isLongWaitEligible: false,
      canSkipIntroMotion: true,
    };
  }
  if (clamped < 8500) {
    return {
      stage: "validating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 2,
      stepHeading: "Checking the conversation",
      statusText: "Verifying speaker balance, visual cues, and timing...",
      fallbackNotice: null,
      voicesReadyCount: 0,
      voicesTargetCount,
      voiceCountText: `Compiling voices: 0/${voicesTargetCount} ready`,
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 2,
      broadcastBeatId: "cast_arrival",
      broadcastBeatLabel: "Setting up the broadcast room",
      isLongWaitEligible: false,
      canSkipIntroMotion: true,
    };
  }
  if (clamped < 26_000) {
    const voicesReadyCount = Math.min(
      voicesTargetCount - 1,
      Math.floor(((clamped - 8500) / 17_500) * voicesTargetCount),
    );
    return {
      stage: "compiling_quick",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 3,
      stepHeading: "Recording host voices",
      statusText: `Preparing ${voicesReadyCount} of ${voicesTargetCount} studio voices...`,
      fallbackNotice: null,
      voicesReadyCount,
      voicesTargetCount,
      voiceCountText: `Compiling voices: ${voicesReadyCount}/${voicesTargetCount} ready`,
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 3,
      broadcastBeatId: "mics_live",
      broadcastBeatLabel: `Mic check (${voicesReadyCount}/${voicesTargetCount} voices)`,
      isLongWaitEligible: false,
      canSkipIntroMotion: true,
    };
  }
  return {
    stage: "ready_to_play",
    showLoadingPanel: true,
    showFullStudio: false,
    panelTitle: "Preparing your conversation",
    stepNumber: 4,
    stepHeading: "Studio ready — On Air",
    statusText: "All studio voices are ready. Tap to play the sample preview.",
    fallbackNotice: null,
    voicesReadyCount: voicesTargetCount,
    voicesTargetCount,
    voiceCountText: `Compiled voices: ${voicesTargetCount}/${voicesTargetCount} ready`,
    canStartPodcast: true,
    canRetry: false,
    isConfigBlocked: false,
    hostCount,
    broadcastBeatNumber: 4,
    broadcastBeatId: "ready_to_broadcast",
    broadcastBeatLabel: "Studio ready — On Air",
    isLongWaitEligible: false,
    canSkipIntroMotion: true,
  };
}

export interface KuroAppShellProps {
  ttsRequestIntervalMs?: number;
}

/**
 * Five-screen WP-012.5 client application orchestrator mounted on `/` so switching between
 * Home, Podcast Generator, Broadcast Preparation, Portrait Player, and Session Episodes keeps
 * in-memory compiled WAVs and form drafts intact across navigation.
 */
export function KuroAppShell({ ttsRequestIntervalMs }: KuroAppShellProps = {}) {
  const { store, state, activeEntry, activeQueue, continueEntry } =
    useSessionEpisodes(ttsRequestIntervalMs);

  const [screen, setScreen] = useState<KuroScreen>("home");
  const [showSplash, setShowSplash] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [savingOfflineIds, setSavingOfflineIds] = useState<Record<string, boolean>>({});
  const [preparingEntryId, setPreparingEntryId] = useState<string | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  } | null>(null);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [isInstallingPwa, setIsInstallingPwa] = useState(false);
  const [dailyRemaining, setDailyRemaining] = useState(DAILY_EPISODE_LIMIT);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [workspaceModeRequest, setWorkspaceModeRequest] = useState<{
    mode: CreateWorkspaceMode;
    seq: number;
  } | null>(null);

  const [input, setInput] = useState("");
  const [plan, setPlan] = useState<ModulePlan | null>(null);
  const series = useModuleSeries(store);
  const [tone, setTone] = useState<Tone>("casual");
  const [selectedLength, setLength] = useState<EpisodeLength>("quick");
  const length = plan?.locked ? "deep" : selectedLength;
  const [hostCount, setHostCount] = useState<2 | 3>(2);
  const [studioStyle, setStudioStyle] = useState<StudioStyleConfig>(() =>
    cloneStudioStyleConfig(DEFAULT_STUDIO_STYLE_CONFIG),
  );
  const [scriptPhase, setScriptPhase] = useState<ScriptLoadingPhase>("idle");
  const [mockLoadingStartMs, setMockLoadingStartMs] = useState<number | null>(null);
  const [mockLoadingElapsedMs, setMockLoadingElapsedMs] = useState(0);
  const [mockLoadingRunId, setMockLoadingRunId] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<{ message: string; retryable: boolean } | null>(
    null,
  );

  const isSubmittingRef = useRef(false);
  const didInitHashRef = useRef(false);
  const scriptAbortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mobileSlotNode, setMobileSlotNode] = useState<HTMLDivElement | null>(null);
  const errorCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (didInitHashRef.current) return;
    didInitHashRef.current = true;
    window.requestAnimationFrame(() => {
      const remaining = getDailyGenerationsRemaining();
      setDailyRemaining(remaining);
      setDailyLimitReached(remaining === 0);
    });
    const initialScreen = hashToScreen(window.location.hash);
    if (initialScreen && initialScreen !== "home") {
      const plan = resolveScreenNavigation({
        currentScreen: "home",
        targetScreen: initialScreen,
        hasActivePreparation: false,
        hasActivePlayableSession: false,
        hasAnyViewableEpisode: false,
      });
      window.requestAnimationFrame(() => {
        setShowSplash(false);
        setScreen(plan.nextScreen);
      });
    }
  }, []);

  useEffect(() => {
    const checkStandalone = () => {
      const standaloneMq = window.matchMedia("(display-mode: standalone)").matches;
      const iosStandalone = Boolean(
        (navigator as Navigator & { standalone?: boolean }).standalone,
      );
      setIsStandalone(standaloneMq || iosStandalone);
    };
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredInstallPrompt(
        event as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
        },
      );
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsInstallModalOpen(false);
      setIsStandalone(true);
    };

    const raf = window.requestAnimationFrame(checkStandalone);
    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener("change", checkStandalone);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.cancelAnimationFrame(raf);
      mq.removeEventListener("change", checkStandalone);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handlePromptInstall = useCallback(async () => {
    if (!deferredInstallPrompt || isInstallingPwa) return;
    setIsInstallingPwa(true);
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredInstallPrompt(null);
        setIsInstallModalOpen(false);
      }
    } catch {
      // Ignore user cancellation / platform refusal cleanly.
    } finally {
      setIsInstallingPwa(false);
    }
  }, [deferredInstallPrompt, isInstallingPwa]);

  const preparingEntry = preparingEntryId ? store.getEntryById(preparingEntryId) : null;
  const loadingView = deriveBatchUnifiedLoadingView({
    scriptPhase,
    episode: preparingEntry?.episode ?? null,
    compilerSnapshot: preparingEntry?.snapshot ?? null,
    hostCount,
  });

  const navigateToScreen = useCallback(
    (
      target: KuroScreen,
      pushHistory = true,
      options?: { preserveBackgroundPreparation?: boolean },
    ) => {
      const liveState = store.getState();
      const liveContinue = store.getContinueListeningEntry();
      const livePreparing = preparingEntryId ? store.getEntryById(preparingEntryId) : null;
      const liveActive = liveState.activeEntryId
        ? liveState.sampleEntry?.entryId === liveState.activeEntryId
          ? liveState.sampleEntry
          : store.getEntryById(liveState.activeEntryId)
        : null;
      const hasActivePreparation =
        scriptPhase !== "idle" ||
        (livePreparing !== null && !livePreparing.snapshot.hasStartedPodcast);
      const plan = resolveScreenNavigation({
        currentScreen: screen,
        targetScreen: target,
        hasActivePreparation,
        hasActivePlayableSession: Boolean(
          liveActive && liveActive.snapshot.hasStartedPodcast,
        ),
        hasAnyViewableEpisode: Boolean(liveContinue || liveState.sampleEntry),
        preserveBackgroundPreparation: options?.preserveBackgroundPreparation ?? false,
      });

      if (plan.cancelActivePreparation) {
        scriptAbortRef.current?.abort();
        scriptAbortRef.current = null;
        isSubmittingRef.current = false;
        setScriptPhase("idle");
        if (preparingEntryId) {
          store.cancelActiveUnstartedEpisode(preparingEntryId);
          setPreparingEntryId(null);
        }
      }

      if (plan.pauseActivePlayer) {
        store.pauseActivePlayback();
      }

      if (plan.nextScreen !== "prepare") {
        setMockLoadingStartMs(null);
        setMockLoadingElapsedMs(0);
      }

      setScreen(plan.nextScreen);
      if (pushHistory && typeof window !== "undefined") {
        const nextHash = screenToHash(plan.nextScreen);
        if (window.location.hash !== nextHash) {
          window.history.pushState({ screen: plan.nextScreen }, "", nextHash);
        }
      }
    },
    [preparingEntryId, screen, scriptPhase, store],
  );

  useEffect(() => {
    const onPopState = () => {
      const fromHash = hashToScreen(window.location.hash) ?? "home";
      navigateToScreen(fromHash, false);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [navigateToScreen]);

  useEffect(() => {
    const syncNetwork = () => {
      setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine !== false);
    };
    const rafId = window.requestAnimationFrame(syncNetwork);
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
    };
  }, []);

  function focusTextarea() {
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }

  function focusErrorCard() {
    window.requestAnimationFrame(() => {
      errorCardRef.current?.focus();
    });
  }

  function handleInputChange(nextValue: string) {
    setInput(nextValue);
    if (fieldError) setFieldError(null);
    if (requestError) setRequestError(null);
  }

  async function handleSubmit() {
    if (isSubmittingRef.current) return;

    const trimmed = (plan?.parts[0].input ?? input).trim();
    if (trimmed.length === 0) {
      setFieldError(
        `Enter a topic or paste study material (at least ${INPUT_MIN_CHARS} characters).`,
      );
      setRequestError(null);
      focusTextarea();
      return;
    }
    if (trimmed.length < INPUT_MIN_CHARS) {
      setFieldError(`Enter at least ${INPUT_MIN_CHARS} characters so Kuro has enough context.`);
      setRequestError(null);
      focusTextarea();
      return;
    }
    if (trimmed.length > INPUT_MAX_CHARS) {
      setFieldError(
        `Keep your topic or pasted notes under ${INPUT_MAX_CHARS.toLocaleString()} characters (~400 words).`,
      );
      setRequestError(null);
      focusTextarea();
      return;
    }

    const activeHostKeys = hostCount === 3 ? (["maya", "leo", "sam"] as const) : (["maya", "leo"] as const);
    const hostNames = Object.fromEntries(activeHostKeys.flatMap((key) => {
      const custom = studioStyle.displayNames[key]?.trim();
      const canonical = key === "maya" ? "Maya" : key === "leo" ? "Leo" : "Sam";
      return custom && custom !== canonical ? [[key, custom]] : [];
    }));
    const requestCheck = CreateEpisodeRequestSchema.safeParse({
      input: trimmed,
      ...(plan ? { modulePart: { part: 1, total: plan.parts.length } } : {}),
      tone,
      length,
      hostCount,
      ...(Object.keys(hostNames).length ? { hostNames } : {}),
    });
    if (!requestCheck.success) {
      setFieldError("Check your topic and selected options before continuing.");
      setRequestError(null);
      focusTextarea();
      return;
    }

    const nameCheck = validateKuromateDisplayNames(studioStyle.displayNames, hostCount);
    if (!nameCheck.valid) {
      setFieldError(nameCheck.firstError ?? "Fix invalid Kuromate display names in Studio.");
      setRequestError(null);
      return;
    }

    if (dailyLimitReached || isDailyGenerationLimitReached()) {
      setDailyRemaining(0);
      setDailyLimitReached(true);
      setFieldError(null);
      setRequestError(null);
      return;
    }

    const controller = new AbortController();
    scriptAbortRef.current = controller;
    isSubmittingRef.current = true;
    setFieldError(null);
    setRequestError(null);
    setPreparingEntryId(null);
    setScriptPhase("generating");
    setScreen("prepare");
    if (typeof window !== "undefined" && window.location.hash !== "#prepare") {
      window.history.pushState({ screen: "prepare" }, "", "#prepare");
    }

    try {
      const returnToCreateOnError = () => {
        setScriptPhase("idle");
        setScreen("create");
        if (typeof window !== "undefined" && window.location.hash !== "#create") {
          window.history.replaceState({ screen: "create" }, "", screenToHash("create"));
        }
      };

      const response = await fetch("/api/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(requestCheck.data),
      });

      if (controller.signal.aborted) return;

      setScriptPhase("validating");

      let json: unknown;
      try {
        json = await response.json();
      } catch {
        if (!controller.signal.aborted) {
          returnToCreateOnError();
          setRequestError({
            message:
              "The server returned an unreadable response. Your text is safe—please try again.",
            retryable: true,
          });
          focusErrorCard();
        }
        return;
      }

      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });

      if (controller.signal.aborted) return;

      const parsed = CreateEpisodeResponseSchema.safeParse(json);
      if (!parsed.success) {
        returnToCreateOnError();
        setRequestError({
          message: "Received an unexpected episode response format. Please try again.",
          retryable: true,
        });
        focusErrorCard();
        return;
      }

      if (!parsed.data.ok) {
        returnToCreateOnError();
        if (response.status === 429 && response.headers.get("x-kuro-limit-scope") === "daily") {
          setDailyRemaining(0);
          setDailyLimitReached(true);
          setRequestError(null);
          return;
        }
        if (parsed.data.error.code === "INVALID_INPUT") {
          setFieldError(parsed.data.error.message);
          focusTextarea();
        } else {
          setRequestError({
            message: parsed.data.error.message,
            retryable: parsed.data.error.retryable,
          });
          focusErrorCard();
        }
        return;
      }

      const episodeCheck = EpisodeSchema.safeParse(parsed.data.episode);
      if (!episodeCheck.success) {
        returnToCreateOnError();
        setRequestError({
          message: "The returned episode could not be verified. Please try again.",
          retryable: true,
        });
        focusErrorCard();
        return;
      }

      const usedFallback = response.headers.get("x-kuro-fallback-used") === "true";
      const source = episodeCheck.data.status === "ready" ? "generated" : "mock";
      if (source === "generated") {
        const updated = recordDailyGenerationSuccess();
        const nextRemaining = Math.max(0, DAILY_EPISODE_LIMIT - updated.count);
        setDailyRemaining(nextRemaining);
        setDailyLimitReached(nextRemaining === 0);
      }
      const created = store.createSessionEpisode({
        episode: plan ? labelPart(episodeCheck.data, plan, crypto.randomUUID(), 0) : episodeCheck.data,
        source,
        usedFallback: source === "generated" ? usedFallback : false,
        requestedOptions: { tone, length, hostCount },
        studioStyle: cloneStudioStyleConfig(studioStyle),
      });
      if (plan) {
        series.start(plan, created, requestCheck.data);
        setPlan(null);
      }
      setPreparingEntryId(created.entryId);
      setScriptPhase("idle");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setScriptPhase("idle");
        setScreen("create");
        if (typeof window !== "undefined" && window.location.hash !== "#create") {
          window.history.replaceState({ screen: "create" }, "", screenToHash("create"));
        }
        setRequestError({
          message: "Could not reach the episode service. Check your connection and try again.",
          retryable: true,
        });
        focusErrorCard();
      }
    } finally {
      if (scriptAbortRef.current === controller) {
        scriptAbortRef.current = null;
        isSubmittingRef.current = false;
      }
    }
  }

  function handleTrySample() {
    if (isSubmittingRef.current) return;
    setFieldError(null);
    setRequestError(null);
    setScriptPhase("idle");
    if (preparingEntryId) {
      store.cancelActiveUnstartedEpisode(preparingEntryId);
      setPreparingEntryId(null);
    }
    const sample = EpisodeSchema.parse(getFeaturedSampleEpisode());
    store.openSamplePreview(sample, cloneStudioStyleConfig(studioStyle));
    navigateToScreen("player");
  }

  function handleCancelPreparation() {
    scriptAbortRef.current?.abort();
    scriptAbortRef.current = null;
    isSubmittingRef.current = false;
    setScriptPhase("idle");
    if (preparingEntryId) {
      store.cancelActiveUnstartedEpisode(preparingEntryId);
      setPreparingEntryId(null);
    }
    navigateToScreen("create");
    focusTextarea();
  }

  async function handleOpenSessionEpisode(entryId: string, mode: "continue" | "replay") {
    const opened = await store.openEpisodeAsync(entryId, { mode, isOnline });
    if (!opened) return;
    if (!opened.snapshot.hasStartedPodcast && !opened.snapshot.canPlay) {
      setPreparingEntryId(opened.entryId);
      navigateToScreen("prepare");
      return;
    }
    navigateToScreen(opened.snapshot.hasStartedPodcast ? "player" : "prepare");
  }

  async function handleSaveOffline(entryId: string) {
    setSavingOfflineIds((prev) => ({ ...prev, [entryId]: true }));
    try {
      return await store.saveEpisodeOffline(entryId);
    } finally {
      setSavingOfflineIds((prev) => {
        const next = { ...prev };
        delete next[entryId];
        return next;
      });
    }
  }

  async function handleRemoveOfflineCopy(entryId: string) {
    setSavingOfflineIds((prev) => ({ ...prev, [entryId]: true }));
    try {
      return await store.removeOfflineCopy(entryId);
    } finally {
      setSavingOfflineIds((prev) => {
        const next = { ...prev };
        delete next[entryId];
        return next;
      });
    }
  }

  function handleSelectStarterTopic(prompt: string) {
    setPlan(null);
    setInput(prompt);
    setFieldError(null);
    setRequestError(null);
    navigateToScreen("create");
    focusTextarea();
  }

  function handleNavClick(dest: KuroNavDestination) {
    const isBusyBackground =
      scriptPhase !== "idle" ||
      (preparingEntry !== null && !preparingEntry.snapshot.hasStartedPodcast);
    navigateToScreen(dest, true, {
      preserveBackgroundPreparation: isBusyBackground && screen === "prepare",
    });
  }

  function handleOpenBackgroundPreparation() {
    if (loadingView.stage === "ready_to_play" && preparingEntry && loadingView.canStartPodcast) {
      preparingEntry.controller.startPodcast();
      if (preparingEntry.controller.getSnapshot().hasStartedPodcast) {
        setPreparingEntryId(null);
        setScreen("player");
        if (typeof window !== "undefined" && window.location.hash !== "#player") {
          window.history.pushState({ screen: "player" }, "", "#player");
        }
        return;
      }
    }
    navigateToScreen("prepare", true, { preserveBackgroundPreparation: true });
  }

  const isBackgroundCooking =
    loadingView.stage === "generating_script" ||
    loadingView.stage === "validating_script" ||
    loadingView.stage === "compiling_quick" ||
    loadingView.stage === "compiling_opening";
  const hasRealPreparation =
    isBackgroundCooking ||
    scriptPhase !== "idle" ||
    (preparingEntry !== null && !preparingEntry.snapshot.hasStartedPodcast);
  const isMockPreviewActive = mockLoadingStartMs !== null && !hasRealPreparation;

  useEffect(() => {
    if (!isMockPreviewActive || mockLoadingStartMs === null) return;
    const id = window.setInterval(() => {
      const nextElapsed = Math.min(MOCK_LOADING_TOTAL_MS, Date.now() - mockLoadingStartMs);
      setMockLoadingElapsedMs(nextElapsed);
      if (nextElapsed >= MOCK_LOADING_TOTAL_MS) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [isMockPreviewActive, mockLoadingStartMs]);

  function handleStartMockLoadingPreview() {
    if (hasRealPreparation) return;
    setMockLoadingStartMs(Date.now());
    setMockLoadingElapsedMs(0);
    setMockLoadingRunId((prev) => prev + 1);
    setScreen("prepare");
    if (typeof window !== "undefined" && window.location.hash !== "#prepare") {
      window.history.pushState({ screen: "prepare" }, "", "#prepare");
    }
  }

  function handleExitMockLoadingPreview() {
    setMockLoadingStartMs(null);
    setMockLoadingElapsedMs(0);
    navigateToScreen("create");
  }

  const mockLoadingView = isMockPreviewActive
    ? buildMockLoadingPreviewView(mockLoadingElapsedMs, hostCount)
    : null;
  const mockLoadingEpisode = isMockPreviewActive ? getFixtureByHostCount(hostCount) : null;

  const isBackgroundReady =
    loadingView.stage === "ready_to_play" &&
    preparingEntry !== null &&
    !preparingEntry.snapshot.hasStartedPodcast;
  const backgroundPrepProgress = computeHonestWarmupProgress(loadingView);
  const backgroundPrepHeadline =
    loadingView.stage === "generating_script"
      ? "Writing script..."
      : loadingView.stage === "validating_script"
        ? "Checking cues..."
        : loadingView.stage === "compiling_quick" || loadingView.stage === "compiling_opening"
          ? `Voices ${loadingView.voicesReadyCount}/${loadingView.voicesTargetCount}`
          : isBackgroundReady
            ? "Ready! Tap to watch"
            : undefined;
  const backgroundEpisodeTitle =
    preparingEntry?.episode.title ?? (input.trim() || "Preparing your conversation");

  // Reserve FloatingKuroIsland strictly for active background generation on #episodes
  // (+ Create new episode sits naturally in the Your Kuro Episodes heading row once >= 1 episode exists).
  const episodesFloatingMode: FloatingIslandMode = isBackgroundCooking
    ? "cooking"
    : "hidden";
  const shellFloatingMode: FloatingIslandMode =
    screen === "home" || screen === "create"
      ? isBackgroundCooking
        ? "cooking"
        : isBackgroundReady
          ? "ready"
          : "hidden"
      : "hidden";

  const showMobileNavPadding = shouldShowMobileBottomNav(screen);
  const isImmersivePlayer = screen === "player";

  // Lock document scroll strictly while viewing the immersive full-screen player on < 1024px viewports.
  useEffect(() => {
    if (!isImmersivePlayer) return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    const applyLock = () => {
      if (mq.matches) {
        html.style.overflow = "hidden";
        html.style.overscrollBehavior = "none";
        body.style.overflow = "hidden";
        body.style.overscrollBehavior = "none";
        window.scrollTo(0, 0);
      } else {
        html.style.overflow = prevHtmlOverflow;
        html.style.overscrollBehavior = prevHtmlOverscroll;
        body.style.overflow = prevBodyOverflow;
        body.style.overscrollBehavior = prevBodyOverscroll;
      }
    };

    applyLock();
    mq.addEventListener("change", applyLock);
    return () => {
      mq.removeEventListener("change", applyLock);
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isImmersivePlayer]);

  // Progressive orientation lock on touch phones (supported in installed PWAs / fullscreen Android browsers).
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const orientation = window.screen?.orientation as
      | { lock?: (mode: string) => Promise<void> }
      | undefined;
    orientation?.lock?.("portrait-primary")?.catch(() => {
      // Unsupported outside fullscreen/installed PWA — CSS landscape guard stays active.
    });
  }, [isImmersivePlayer]);

  // Every screen now sits on the brown Kuro environment; `tone` controls nav contrast only.
  const isStudioScreen = screen === "home" || screen === "episodes";
  const showAmbientBackdrop = screen === "create" || screen === "episodes" || screen === "prepare";
  const navTone: "default" | "studio" = "studio";

  return (
    <div
      className="relative isolate min-h-dvh bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-ink)]"
    >
      {showAmbientBackdrop ? (
        <div
          aria-hidden="true"
          data-kuro-ambient-backdrop="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="kuro-ambient-studio-grid absolute inset-0" />
          <div className="kuro-ambient-studio-wash absolute inset-0" />
          <div className="kuro-studio-grain absolute inset-0" />
        </div>
      ) : null}

      {showSplash ? <SplashScreen onFinish={() => setShowSplash(false)} /> : null}

      <div className="relative z-10">
        <div className={isImmersivePlayer ? "hidden lg:block" : undefined}>
          <AppNavigation
            currentScreen={screen}
            sessionCount={state.entries.length}
            hasActivePreparation={screen === "prepare"}
            showInstallButton={!isStandalone}
            onOpenInstall={() => setIsInstallModalOpen(true)}
            onNavigate={handleNavClick}
            onLogoEasterEgg={handleStartMockLoadingPreview}
            mobileSlotRef={setMobileSlotNode}
            tone={navTone}
          />
        </div>

        <main
          className={
            isImmersivePlayer
              ? "relative z-10 mx-auto w-full p-0 lg:max-w-[1160px] lg:px-6 lg:pt-3.5 lg:pb-5"
              : isStudioScreen
                ? `relative z-10 w-full ${screen === "episodes" && showMobileNavPadding ? "pb-24 md:pb-0" : "pb-0"}`
                : `relative z-10 mx-auto w-full max-w-[1160px] px-3 pt-4 sm:px-6 sm:pt-6 ${
                    screen === "prepare"
                      ? "pb-0 md:pb-6"
                      : showMobileNavPadding
                        ? "pb-24 md:pb-10"
                        : "pb-8"
                  }`
          }
        >
        {series.progress && (
          <div className="mx-auto my-3 max-w-[1040px] px-3">
            <div role="status" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#FAF7F2]/15 bg-[#211D19]/95 px-4 py-2 text-sm text-[#FAF7F2] shadow-lg backdrop-blur-md">
              <span className="min-w-0 flex-auto">{series.progress.message}</span>
              {series.progress.failed && (
                <button type="button" className="min-h-11 rounded-full bg-[#FFAA78] px-4 font-bold text-[#211D19] hover:bg-[#FFC49F]" onClick={series.retry}>Retry</button>
              )}
              <button type="button" className="min-h-11 rounded-full border border-white/15 bg-white/5 px-4 font-semibold hover:bg-white/10" onClick={series.stop}>Stop series</button>
            </div>
          </div>
        )}
        {/* Keep HomeScreen mounted & paused on Create/Episodes/Player so returning to Home renders 3D Kuro on frame 0 with zero SVG flash; unmount only on Prepare so LoadingStudio owns WebGL. */}
        {screen !== "prepare" ? (
          <div
            hidden={screen !== "home"}
            inert={screen !== "home" ? true : undefined}
            aria-hidden={screen !== "home" ? true : undefined}
          >
            <HomeScreen
              isActive={screen === "home"}
              sessionCount={state.entries.length}
              continueEntry={continueEntry}
              mobileIslandSlotNode={mobileSlotNode}
              onCreateNew={() => {
                setWorkspaceModeRequest((prev) => ({ mode: "create", seq: (prev?.seq ?? 0) + 1 }));
                navigateToScreen("create");
              }}
              onOpenEpisodes={() => navigateToScreen("episodes")}
              onContinueListening={(entryId) => handleOpenSessionEpisode(entryId, "continue")}
            />
          </div>
        ) : null}

        {screen === "create" ? (
          <div className="space-y-4">
            {requestError ? (
              <div className="mx-auto w-full max-w-[1040px]">
                <RecoverableErrorCard
                  message={requestError.message}
                  retryable={requestError.retryable}
                  containerRef={errorCardRef}
                  onRetry={handleSubmit}
                  onEdit={() => {
                    setRequestError(null);
                    focusTextarea();
                  }}
                  onTrySample={handleTrySample}
                  onDismiss={() => setRequestError(null)}
                />
              </div>
            ) : null}
            <CreationForm
              input={plan?.parts[0].input ?? input}
              plan={plan}
              onPlan={(next) => { setPlan(next); setFieldError(null); setRequestError(null); }}
              tone={tone}
              length={length}
              hostCount={hostCount}
              studioStyle={studioStyle}
              workspaceModeRequest={workspaceModeRequest}
              dailyRemaining={dailyRemaining}
              dailyLimitReached={dailyLimitReached}
              isSubmitting={scriptPhase !== "idle"}
              fieldError={fieldError}
              textareaRef={textareaRef}
              onInputChange={handleInputChange}
              onToneChange={setTone}
              onLengthChange={setLength}
              onHostCountChange={setHostCount}
              onStudioStyleChange={setStudioStyle}
              onOpenEpisodes={() => handleNavClick("episodes")}
              onSubmit={handleSubmit}
            />
          </div>
        ) : null}

        {screen === "prepare" ? (
          isMockPreviewActive && mockLoadingView ? (
            <GenerationStatus
              key={`mock-loading-${mockLoadingRunId}`}
              view={mockLoadingView}
              episode={mockLoadingEpisode}
              topicPreview="Studio Warm-Up Preview"
              studioStyle={studioStyle}
              isPreviewMode
              onReplayPreview={handleStartMockLoadingPreview}
              onExitPreview={handleExitMockLoadingPreview}
              onStartPodcast={() => {
                setMockLoadingStartMs(null);
                setMockLoadingElapsedMs(0);
                handleTrySample();
              }}
              onRetryFailedTurns={handleStartMockLoadingPreview}
              onCancelAndEdit={handleExitMockLoadingPreview}
            />
          ) : (
            <GenerationStatus
              view={loadingView}
              episode={preparingEntry?.episode ?? null}
              topicPreview={input}
              studioStyle={preparingEntry?.studioStyle ?? studioStyle}
              onStartPodcast={() => {
                if (!preparingEntry) return;
                preparingEntry.controller.startPodcast();
                if (preparingEntry.controller.getSnapshot().hasStartedPodcast) {
                  setPreparingEntryId(null);
                  setScreen("player");
                  if (typeof window !== "undefined" && window.location.hash !== "#player") {
                    window.history.pushState({ screen: "player" }, "", "#player");
                  }
                }
              }}
              onRetryFailedTurns={() => preparingEntry?.controller.retryFailedTurns()}
              onCancelAndEdit={handleCancelPreparation}
              onBrowseEpisodes={() =>
                navigateToScreen("episodes", true, { preserveBackgroundPreparation: true })
              }
              onTrySample={handleTrySample}
            />
          )
        ) : null}

        {screen === "player" && activeEntry && activeQueue ? (
          <EpisodePlayer
            episode={activeEntry.episode}
            source={activeEntry.source}
            usedFallback={activeEntry.usedFallback}
            queue={activeQueue}
            requestedOptions={activeEntry.requestedOptions}
            studioStyle={activeEntry.studioStyle ?? studioStyle}
            savedOffline={activeEntry.savedOffline}
            isSavingOffline={Boolean(savingOfflineIds[activeEntry.entryId])}
            onSaveOffline={() => handleSaveOffline(activeEntry.entryId)}
            onRemoveOfflineCopy={() => handleRemoveOfflineCopy(activeEntry.entryId)}
            getAudioWavBlob={(batchIndex) =>
              activeEntry.controller.getFullWavBlob() ??
              activeEntry.controller.getBatchWavBlob(batchIndex)
            }
            onBack={() => {
              store.pauseActivePlayback();
              navigateToScreen(activeEntry.source === "sample" ? "home" : "episodes");
            }}
            onOpenEpisodes={() => navigateToScreen("episodes")}
            onCreateAnother={() => navigateToScreen("create")}
          />
        ) : null}

        {screen === "episodes" ? (
          <SessionEpisodesScreen
            entries={state.entries}
            activeEntryId={state.activeEntryId}
            evictedCount={state.evictedCount}
            isOnline={isOnline}
            savingOfflineIds={savingOfflineIds}
            floatingIslandMode={episodesFloatingMode}
            backgroundPrepHeadline={backgroundPrepHeadline}
            backgroundPrepTitle={backgroundEpisodeTitle}
            backgroundPrepProgress={backgroundPrepProgress}
            onOpenBackgroundPreparation={handleOpenBackgroundPreparation}
            onPlayEpisode={handleOpenSessionEpisode}
            onSaveOffline={handleSaveOffline}
            onRemoveOfflineCopy={handleRemoveOfflineCopy}
            onRemoveEpisode={(entryId) => store.removeSessionEpisode(entryId)}
            onCreateAnother={() =>
              navigateToScreen("create", true, { preserveBackgroundPreparation: isBackgroundCooking })
            }
            onSelectStarterTopic={handleSelectStarterTopic}
            onTrySample={handleTrySample}
          />
        ) : null}
        </main>

        {shellFloatingMode !== "hidden" ? (
          <FloatingKuroIsland
            visible
            mode={shellFloatingMode}
            headline={backgroundPrepHeadline}
            episodeTitle={backgroundEpisodeTitle}
            progress={backgroundPrepProgress}
            onOpenPreparation={handleOpenBackgroundPreparation}
            onCreateEpisode={() => navigateToScreen("create")}
          />
        ) : null}
      <InstallAppModal
        isOpen={isInstallModalOpen}
        canPromptInstall={Boolean(deferredInstallPrompt)}
        isInstalling={isInstallingPwa}
        onPromptInstall={() => void handlePromptInstall()}
        onClose={() => setIsInstallModalOpen(false)}
      />
      </div>

      <div
        data-kuro-phone-landscape-guard="true"
        role="status"
        className="kuro-phone-landscape-guard fixed inset-0 z-[100] flex-col items-center justify-center gap-4 bg-[#141210] px-6 text-center text-[#FAF7F2]"
      >
        <Smartphone aria-hidden="true" className="h-12 w-12 text-[#D94B2B]" strokeWidth={1.6} />
        <p className="font-display text-lg font-semibold">Rotate your phone upright to use Kuro</p>
      </div>
    </div>
  );
}
