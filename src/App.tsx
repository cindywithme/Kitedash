/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChaptersPanel } from './components/ChaptersPanel';
import { HangarPanel } from './components/HangarPanel';
import { HudOverlay } from './components/HudOverlay';
import { PauseOverlay } from './components/PauseOverlay';
import { RecordsPanel } from './components/RecordsPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { SummaryOverlay } from './components/SummaryOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { SoundEngine } from './game/audio';
import { CHAPTERS, KITES, TRAILS } from './game/catalog';
import { GameEngine } from './game/engine';
import { countCollectedShards, loadSave, medalRank, persistSave, resetSave } from './game/storage';
import { GameScreen, HudSnapshot, RunSummary, SaveData, Settings } from './game/types';

function makeInitialHud(muted: boolean): HudSnapshot {
  return {
    screen: 'TITLE',
    mode: 'CHAPTER',
    chapterId: CHAPTERS[0].id,
    chapterTitle: CHAPTERS[0].title,
    chapterIndex: 1,
    score: 0,
    distance: 0,
    targetDistance: Math.round(CHAPTERS[0].length * 0.08),
    progressRatio: 0,
    timeSec: 0,
    combo: 1,
    maxCombo: 1,
    integrity: 3,
    maxIntegrity: 3,
    dashCharges: 2,
    dashMaxCharges: 2,
    dashRechargeRatio: 0,
    shardsCollected: [false, false, false],
    speedKmh: 0,
    inSweetSpot: false,
    tethered: false,
    notesThisRun: 0,
    swingsDone: 0,
    biomeName: CHAPTERS[0].title,
    muted,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [returnTarget, setReturnTarget] = useState<'TITLE' | 'PAUSED' | 'SUMMARY'>('TITLE');
  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud(save.settings.muted));
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const hasTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    setIsTouchDevice(hasTouch);
  }, []);

  // Initialize decoupled Canvas engine & Web Audio engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sound = new SoundEngine(saveRef.current.settings);
    soundRef.current = sound;

    const engine = new GameEngine(canvas, sound, saveRef.current.settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onFirstSwing: () => {
        if (!saveRef.current.tutorialSeen) {
          updateSave((prev) => ({ ...prev, tutorialSeen: true }));
        }
      },
      onPauseRequest: () => {
        const cur = engineRef.current;
        if (!cur) return;
        setScreen((prev) => {
          if (prev === 'PLAYING') {
            cur.pause();
            return 'PAUSED';
          }
          if (prev === 'PAUSED') {
            cur.resume();
            return 'PLAYING';
          }
          return prev;
        });
      },
      onQuickRestartRequest: () => {
        const cur = engineRef.current;
        if (!cur) return;
        setSummary(null);
        setScreen('PLAYING');
        if (lastRunRef.current.mode === 'ENDLESS') {
          cur.startEndless();
        } else {
          cur.startChapter(lastRunRef.current.chapterId);
        }
      },
      onRunComplete: (raw) => {
        const prevSave = saveRef.current;
        let enriched = { ...raw };

        updateSave((prev) => {
          const nextChapters = { ...prev.chapters };
          let extraNotes = 0;

          if (raw.mode === 'CHAPTER' && raw.chapterId) {
            const existing = nextChapters[raw.chapterId] ?? {
              bestTime: null,
              bestScore: 0,
              medal: 'NONE' as const,
              shards: [false, false, false] as [boolean, boolean, boolean],
              clears: 0,
            };
            const mergedShards: [boolean, boolean, boolean] = [
              existing.shards[0] || raw.shardsCollected[0],
              existing.shards[1] || raw.shardsCollected[1],
              existing.shards[2] || raw.shardsCollected[2],
            ];
            let newShards = 0;
            for (let i = 0; i < 3; i++) {
              if (!existing.shards[i] && raw.shardsCollected[i]) newShards++;
            }
            const isNewBestScore = raw.score > existing.bestScore;
            const isNewBestTime =
              raw.outcome === 'CLEARED' &&
              (existing.bestTime === null || raw.timeSec < existing.bestTime);
            const bestMedal =
              medalRank(raw.medal) > medalRank(existing.medal) ? raw.medal : existing.medal;

            nextChapters[raw.chapterId] = {
              bestTime: isNewBestTime ? raw.timeSec : existing.bestTime,
              bestScore: Math.max(existing.bestScore, raw.score),
              medal: bestMedal,
              shards: mergedShards,
              clears: raw.outcome === 'CLEARED' ? existing.clears + 1 : existing.clears,
            };

            enriched = {
              ...raw,
              newShardsCount: newShards,
              bestTimeBefore: existing.bestTime,
              isNewBestScore,
              isNewBestTime,
              isNewBestDistance: false,
            };
          } else {
            const isNewBestDist = raw.distance > prev.endlessBestDistance;
            const isNewBestScore = raw.score > prev.endlessBestScore;
            enriched = {
              ...raw,
              isNewBestDistance: isNewBestDist,
              isNewBestScore,
            };
          }

          const historyEntry = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            mode: raw.mode,
            chapterId: raw.chapterId,
            label: raw.chapterTitle,
            score: raw.score,
            distance: raw.distance,
            timeSec: raw.timeSec,
            medal: raw.medal,
            outcome: raw.outcome,
            timestamp: Date.now(),
          };

          const unlockedChapters = new Set(prev.unlockedChapterIds);
          // Also automatically reward unlocking the next chapter on clearing!
          if (raw.outcome === 'CLEARED' && raw.nextChapterId) {
            unlockedChapters.add(raw.nextChapterId);
            extraNotes = 0;
          }

          return {
            ...prev,
            notes: prev.notes + raw.notesEarned + extraNotes,
            unlockedChapterIds: Array.from(unlockedChapters),
            chapters: nextChapters,
            endlessBestDistance:
              raw.mode === 'ENDLESS'
                ? Math.max(prev.endlessBestDistance, raw.distance)
                : prev.endlessBestDistance,
            endlessBestScore:
              raw.mode === 'ENDLESS'
                ? Math.max(prev.endlessBestScore, raw.score)
                : prev.endlessBestScore,
            endlessBestCombo:
              raw.mode === 'ENDLESS'
                ? Math.max(prev.endlessBestCombo, raw.maxCombo)
                : prev.endlessBestCombo,
            totalDistance: prev.totalDistance + raw.distance,
            totalRings: prev.totalRings + raw.ringsHit,
            totalSurges: prev.totalSurges + raw.surges,
            totalCrates: prev.totalCrates + raw.cratesSmashed,
            totalRuns: prev.totalRuns + 1,
            history: [historyEntry, ...prev.history].slice(0, 24),
          };
        });

        // Compute enrichment synchronously for UI snapshot
        if (raw.mode === 'CHAPTER' && raw.chapterId) {
          const ex = prevSave.chapters[raw.chapterId];
          enriched.isNewBestScore = raw.score > (ex?.bestScore ?? 0);
          enriched.isNewBestTime =
            raw.outcome === 'CLEARED' && (ex?.bestTime == null || raw.timeSec < ex.bestTime);
        } else {
          enriched.isNewBestDistance = raw.distance > prevSave.endlessBestDistance;
          enriched.isNewBestScore = raw.score > prevSave.endlessBestScore;
        }

        setSummary(enriched);
        setScreen('SUMMARY');
      },
    });

    engine.setGear(saveRef.current.equippedKiteId, saveRef.current.equippedTrailId);
    engineRef.current = engine;
    engine.startLoop();

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [updateSave]);

  const lastRunRef = useRef<{ mode: 'CHAPTER' | 'ENDLESS'; chapterId: string }>({
    mode: 'CHAPTER',
    chapterId: CHAPTERS[0].id,
  });

  // Sync gear & settings changes into live engine
  useEffect(() => {
    engineRef.current?.setGear(save.equippedKiteId, save.equippedTrailId);
  }, [save.equippedKiteId, save.equippedTrailId]);

  useEffect(() => {
    engineRef.current?.setSettings(save.settings);
    soundRef.current?.updateSettings(save.settings);
  }, [save.settings]);

  // Actions
  const clickUi = () => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
  };

  const launchChapter = (chapterId: string) => {
    clickUi();
    lastRunRef.current = { mode: 'CHAPTER', chapterId };
    setSummary(null);
    setScreen('PLAYING');
    engineRef.current?.startChapter(chapterId);
  };

  const launchEndless = () => {
    clickUi();
    lastRunRef.current = { mode: 'ENDLESS', chapterId: CHAPTERS[0].id };
    setSummary(null);
    setScreen('PLAYING');
    engineRef.current?.startEndless();
  };

  const playNextBestChapter = () => {
    // Jump directly to first unlocked un-cleared chapter, else Dawn Meadow
    const nextUnfinished = CHAPTERS.find(
      (c) => save.unlockedChapterIds.includes(c.id) && (save.chapters[c.id]?.clears ?? 0) === 0
    );
    launchChapter(nextUnfinished?.id ?? CHAPTERS[0].id);
  };

  const handleToggleMute = () => {
    soundRef.current?.unlock();
    updateSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  };

  const handleOpenPanel = (target: GameScreen, from: 'TITLE' | 'PAUSED' | 'SUMMARY') => {
    clickUi();
    setReturnTarget(from);
    setScreen(target);
    if (target !== 'PLAYING' && from !== 'PAUSED') {
      engineRef.current?.setScreen(target);
    }
  };

  const handleClosePanel = () => {
    clickUi();
    setScreen(returnTarget);
    if (returnTarget === 'TITLE') {
      engineRef.current?.setScreen('TITLE');
    }
  };

  const handleReturnTitle = () => {
    clickUi();
    setSummary(null);
    setScreen('TITLE');
    engineRef.current?.setScreen('TITLE');
  };

  const handleUnlockChapter = (chapterId: string) => {
    const ch = CHAPTERS.find((c) => c.id === chapterId);
    if (!ch || save.unlockedChapterIds.includes(chapterId) || save.notes < ch.unlockCost) return;
    clickUi();
    updateSave((prev) => ({
      ...prev,
      notes: prev.notes - ch.unlockCost,
      unlockedChapterIds: [...prev.unlockedChapterIds, chapterId],
    }));
  };

  const handleUnlockKite = (kiteId: string) => {
    const kite = KITES.find((k) => k.id === kiteId);
    if (!kite || save.unlockedKiteIds.includes(kiteId) || save.notes < kite.cost) return;
    if ((kite.requiredShards ?? 0) > countCollectedShards(save)) return;
    clickUi();
    updateSave((prev) => ({
      ...prev,
      notes: prev.notes - kite.cost,
      unlockedKiteIds: [...prev.unlockedKiteIds, kiteId],
      equippedKiteId: kiteId,
    }));
  };

  const handleEquipKite = (kiteId: string) => {
    if (!save.unlockedKiteIds.includes(kiteId)) return;
    clickUi();
    updateSave((prev) => ({ ...prev, equippedKiteId: kiteId }));
  };

  const handleUnlockTrail = (trailId: string) => {
    const trail = TRAILS.find((t) => t.id === trailId);
    if (!trail || save.unlockedTrailIds.includes(trailId) || save.notes < trail.cost) return;
    clickUi();
    updateSave((prev) => ({
      ...prev,
      notes: prev.notes - trail.cost,
      unlockedTrailIds: [...prev.unlockedTrailIds, trailId],
      equippedTrailId: trailId,
    }));
  };

  const handleEquipTrail = (trailId: string) => {
    if (!save.unlockedTrailIds.includes(trailId)) return;
    clickUi();
    updateSave((prev) => ({ ...prev, equippedTrailId: trailId }));
  };

  const handleSettingsChange = (next: Settings) => {
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const handleResetProgress = () => {
    const fresh = resetSave();
    saveRef.current = fresh;
    setSave(fresh);
    setSummary(null);
    engineRef.current?.setGear(fresh.equippedKiteId, fresh.equippedTrailId);
    engineRef.current?.setSettings(fresh.settings);
  };

  // Pointer controls directly on canvas for effortless mouse / tap play
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (e.button === 2) {
      engineRef.current?.setDiveInput(true);
    } else {
      engineRef.current?.setTetherInput(true);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING') return;
    if (e.button === 2) {
      engineRef.current?.setDiveInput(false);
    } else {
      engineRef.current?.setTetherInput(false);
    }
  };

  const showTouchControls =
    screen === 'PLAYING' &&
    (save.settings.controlScheme === 'TOUCH' ||
      (save.settings.controlScheme === 'AUTO' && isTouchDevice));

  const showHint =
    screen === 'PLAYING' &&
    !save.tutorialSeen &&
    hud.swingsDone < 2 &&
    !showTouchControls;

  const nextChapterUnlocked =
    summary?.nextChapterId ? save.unlockedChapterIds.includes(summary.nextChapterId) : false;

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#112032]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Full-viewport live 2D painted world canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={() => {
          engineRef.current?.setTetherInput(false);
          engineRef.current?.setDiveInput(false);
        }}
        className="block h-full w-full cursor-pointer"
      />

      {screen === 'TITLE' && (
        <TitleOverlay
          save={save}
          onPlayJourney={playNextBestChapter}
          onPlayEndless={launchEndless}
          onOpenChapters={() => handleOpenPanel('CHAPTERS', 'TITLE')}
          onOpenHangar={() => handleOpenPanel('HANGAR', 'TITLE')}
          onOpenRecords={() => handleOpenPanel('RECORDS', 'TITLE')}
          onOpenSettings={() => handleOpenPanel('SETTINGS', 'TITLE')}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'PLAYING' && (
        <>
          <HudOverlay
            hud={hud}
            showHint={showHint}
            onPause={() => {
              clickUi();
              engineRef.current?.pause();
              setScreen('PAUSED');
            }}
            onToggleMute={handleToggleMute}
          />
          {showTouchControls && (
            <TouchControls
              dashCharges={hud.dashCharges}
              tethered={hud.tethered}
              onDiveStart={() => engineRef.current?.setDiveInput(true)}
              onDiveEnd={() => engineRef.current?.setDiveInput(false)}
              onTetherStart={() => engineRef.current?.setTetherInput(true)}
              onTetherEnd={() => engineRef.current?.setTetherInput(false)}
              onDash={() => engineRef.current?.triggerDash()}
            />
          )}
        </>
      )}

      {screen === 'PAUSED' && (
        <PauseOverlay
          chapterTitle={hud.chapterTitle}
          muted={save.settings.muted}
          onResume={() => {
            clickUi();
            engineRef.current?.resume();
            setScreen('PLAYING');
          }}
          onRestart={() => {
            if (lastRunRef.current.mode === 'ENDLESS') launchEndless();
            else launchChapter(lastRunRef.current.chapterId);
          }}
          onOpenChapters={() => handleOpenPanel('CHAPTERS', 'PAUSED')}
          onReturnTitle={handleReturnTitle}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'SUMMARY' && summary && (
        <SummaryOverlay
          summary={summary}
          nextUnlocked={nextChapterUnlocked}
          onRetry={() => {
            if (summary.mode === 'ENDLESS') launchEndless();
            else launchChapter(summary.chapterId ?? CHAPTERS[0].id);
          }}
          onNextChapter={() => {
            if (summary.nextChapterId) launchChapter(summary.nextChapterId);
          }}
          onOpenHangar={() => handleOpenPanel('HANGAR', 'SUMMARY')}
          onOpenChapters={() => handleOpenPanel('CHAPTERS', 'SUMMARY')}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {screen === 'CHAPTERS' && (
        <ChaptersPanel
          save={save}
          onSelectChapter={launchChapter}
          onUnlockChapter={handleUnlockChapter}
          onPlayEndless={launchEndless}
          onClose={handleClosePanel}
        />
      )}

      {screen === 'HANGAR' && (
        <HangarPanel
          save={save}
          onUnlockKite={handleUnlockKite}
          onEquipKite={handleEquipKite}
          onUnlockTrail={handleUnlockTrail}
          onEquipTrail={handleEquipTrail}
          onClose={handleClosePanel}
        />
      )}

      {screen === 'RECORDS' && (
        <RecordsPanel save={save} onClose={handleClosePanel} />
      )}

      {screen === 'SETTINGS' && (
        <SettingsPanel
          settings={save.settings}
          onChange={handleSettingsChange}
          onResetProgress={handleResetProgress}
          onClose={handleClosePanel}
        />
      )}
    </div>
  );
}
