"use client";

import { useState, useCallback } from "react";
import { AudioUploader } from "@/components/AudioUploader";
import { AudioRecorder } from "@/components/AudioRecorder";
import { WaveformDisplay } from "@/components/WaveformDisplay";
import { SilenceControls } from "@/components/SilenceControls";
import { detectSilence } from "@/lib/silenceDetection";
import { trimSilence, formatFileSize, formatDuration } from "@/lib/audioProcessor";
import type { AudioProcessingSettings, SilenceRegion, ProcessingProgress } from "@/types/audio";

const DEFAULT_SETTINGS: AudioProcessingSettings = {
  silenceThreshold: -30,
  minSilenceDuration: 0.5,
  targetGapDuration: 1,
};

export default function Home() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [silenceRegions, setSilenceRegions] = useState<SilenceRegion[]>([]);
  const [settings, setSettings] = useState<AudioProcessingSettings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<ProcessingProgress>({
    stage: "idle",
    progress: 0,
    message: "",
  });
  const [inputMode, setInputMode] = useState<"upload" | "record">("upload");

  const handleFileSelect = useCallback((file: File) => {
    // Revoke old URLs
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (processedUrl) URL.revokeObjectURL(processedUrl);

    const url = URL.createObjectURL(file);
    setAudioFile(file);
    setAudioUrl(url);
    setProcessedUrl(null);
    setProcessedBlob(null);
    setSilenceRegions([]);
    setProgress({ stage: "idle", progress: 0, message: "" });
  }, [audioUrl, processedUrl]);

  const handleProcess = useCallback(async () => {
    if (!audioFile) return;

    try {
      setProgress({ stage: "loading", progress: 10, message: "Loading FFmpeg..." });

      // Detect silence
      setProgress({ stage: "detecting", progress: 30, message: "Detecting silence regions..." });
      const regions = await detectSilence(
        audioFile,
        settings.silenceThreshold,
        settings.minSilenceDuration,
        (msg) => setProgress(p => ({ ...p, message: msg }))
      );
      setSilenceRegions(regions);

      // Trim silence
      setProgress({ stage: "processing", progress: 50, message: "Processing audio..." });
      const processed = await trimSilence(
        audioFile,
        regions,
        settings.targetGapDuration,
        (prog, msg) => setProgress({ stage: "processing", progress: 50 + prog * 0.4, message: msg })
      );

      // Revoke old processed URL
      if (processedUrl) URL.revokeObjectURL(processedUrl);

      const url = URL.createObjectURL(processed);
      setProcessedBlob(processed);
      setProcessedUrl(url);
      setProgress({ stage: "done", progress: 100, message: "Processing complete!" });
    } catch (err) {
      console.error("Processing error:", err);
      setProgress({
        stage: "error",
        progress: 0,
        message: err instanceof Error ? err.message : "Processing failed",
      });
    }
  }, [audioFile, settings, processedUrl]);

  const handleDownload = useCallback(() => {
    if (!processedBlob || !audioFile) return;

    const link = document.createElement("a");
    link.href = URL.createObjectURL(processedBlob);
    link.download = `trimmed-${audioFile.name.replace(/\.[^/.]+$/, "")}.mp3`;
    link.click();
    URL.revokeObjectURL(link.href);
  }, [processedBlob, audioFile]);

  const handleReset = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (processedUrl) URL.revokeObjectURL(processedUrl);

    setAudioFile(null);
    setAudioUrl(null);
    setProcessedUrl(null);
    setProcessedBlob(null);
    setSilenceRegions([]);
    setProgress({ stage: "idle", progress: 0, message: "" });
  }, [audioUrl, processedUrl]);

  const isProcessing = progress.stage === "loading" || progress.stage === "detecting" || progress.stage === "processing";

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-2">
            Siren
          </h1>
          <p className="text-muted">
            Automatically trim silent gaps in your audio recordings
          </p>
        </header>

        {/* Main Content */}
        <div className="space-y-6">
          {/* Input Section */}
          {!audioFile && (
            <div className="space-y-4">
              {/* Mode Toggle */}
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => setInputMode("upload")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    inputMode === "upload"
                      ? "bg-accent text-white"
                      : "bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  Upload File
                </button>
                <button
                  onClick={() => setInputMode("record")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    inputMode === "record"
                      ? "bg-accent text-white"
                      : "bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  Record Audio
                </button>
              </div>

              {/* Input Component */}
              <div className="bg-surface rounded-xl p-6">
                {inputMode === "upload" ? (
                  <AudioUploader onFileSelect={handleFileSelect} />
                ) : (
                  <AudioRecorder onRecordingComplete={handleFileSelect} />
                )}
              </div>
            </div>
          )}

          {/* Audio Loaded */}
          {audioFile && (
            <>
              {/* File Info */}
              <div className="flex items-center justify-between bg-surface rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
                    <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{audioFile.name}</p>
                    <p className="text-sm text-muted">{formatFileSize(audioFile.size)}</p>
                  </div>
                </div>
                <button
                  onClick={handleReset}
                  disabled={isProcessing}
                  className="text-muted hover:text-foreground transition-colors disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Original Waveform */}
              <WaveformDisplay
                audioUrl={audioUrl}
                silenceRegions={silenceRegions}
                label="Original Audio"
              />

              {/* Settings */}
              <SilenceControls
                settings={settings}
                onChange={setSettings}
                disabled={isProcessing}
              />

              {/* Process Button */}
              {!processedUrl && (
                <button
                  onClick={handleProcess}
                  disabled={isProcessing}
                  className="w-full py-3 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {progress.message}
                    </span>
                  ) : (
                    "Process Audio"
                  )}
                </button>
              )}

              {/* Progress Bar */}
              {isProcessing && (
                <div className="space-y-2">
                  <div className="h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{ width: `${progress.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Results */}
              {progress.stage === "done" && processedUrl && (
                <div className="space-y-4">
                  {/* Stats */}
                  <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                    <p className="text-green-400 font-medium">
                      Found {silenceRegions.length} silence region{silenceRegions.length !== 1 ? "s" : ""}
                    </p>
                    {silenceRegions.length > 0 && (
                      <p className="text-green-400/70 text-sm mt-1">
                        Total silence trimmed: {silenceRegions.reduce((acc, r) => acc + Math.max(0, r.duration - settings.targetGapDuration), 0).toFixed(1)}s
                      </p>
                    )}
                  </div>

                  {/* Processed Waveform */}
                  <WaveformDisplay
                    audioUrl={processedUrl}
                    label="Processed Audio"
                    accentColor="#22c55e"
                  />

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button
                      onClick={handleDownload}
                      className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download
                    </button>
                    <button
                      onClick={handleReset}
                      className="px-6 py-3 bg-surface hover:bg-surface-hover text-foreground font-medium rounded-lg transition-colors"
                    >
                      New File
                    </button>
                  </div>
                </div>
              )}

              {/* Error State */}
              {progress.stage === "error" && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
                  <p className="text-red-400 font-medium">Error</p>
                  <p className="text-red-400/70 text-sm mt-1">{progress.message}</p>
                  <button
                    onClick={() => setProgress({ stage: "idle", progress: 0, message: "" })}
                    className="mt-3 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-sm transition-colors"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-muted text-sm">
          <p>All processing happens in your browser. Your audio never leaves your device.</p>
        </footer>
      </div>
    </div>
  );
}
