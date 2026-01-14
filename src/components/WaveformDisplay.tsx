"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import WaveSurfer from "wavesurfer.js";
import type { SilenceRegion } from "@/types/audio";
import { formatDuration } from "@/lib/audioProcessor";

interface WaveformDisplayProps {
  audioUrl: string | null;
  silenceRegions?: SilenceRegion[];
  label?: string;
  accentColor?: string;
}

export function WaveformDisplay({
  audioUrl,
  silenceRegions = [],
  label,
  accentColor = "#6366f1",
}: WaveformDisplayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current || !audioUrl) return;

    let isMounted = true;
    let wavesurfer: WaveSurfer | null = null;

    const initWavesurfer = async () => {
      if (!containerRef.current || !isMounted) return;

      wavesurfer = WaveSurfer.create({
        container: containerRef.current,
        waveColor: "#404040",
        progressColor: accentColor,
        cursorColor: "#ffffff",
        barWidth: 2,
        barGap: 1,
        barRadius: 2,
        height: 80,
        normalize: true,
      });

      wavesurferRef.current = wavesurfer;

      wavesurfer.on("ready", () => {
        if (isMounted && wavesurfer) {
          setDuration(wavesurfer.getDuration());
          setIsReady(true);
        }
      });

      wavesurfer.on("audioprocess", () => {
        if (isMounted && wavesurfer) {
          setCurrentTime(wavesurfer.getCurrentTime());
        }
      });

      wavesurfer.on("play", () => isMounted && setIsPlaying(true));
      wavesurfer.on("pause", () => isMounted && setIsPlaying(false));
      wavesurfer.on("finish", () => isMounted && setIsPlaying(false));

      wavesurfer.on("error", (err) => {
        console.warn("WaveSurfer error:", err);
      });

      try {
        await wavesurfer.load(audioUrl);
      } catch (err) {
        // Ignore abort errors during cleanup
        if (err instanceof Error && err.name !== "AbortError") {
          console.warn("Failed to load audio:", err);
        }
      }
    };

    initWavesurfer();

    return () => {
      isMounted = false;
      setIsReady(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);

      if (wavesurfer) {
        try {
          wavesurfer.destroy();
        } catch {
          // Ignore errors during cleanup
        }
      }
      wavesurferRef.current = null;
    };
  }, [audioUrl, accentColor]);

  const togglePlayPause = useCallback(() => {
    if (wavesurferRef.current && isReady) {
      wavesurferRef.current.playPause();
    }
  }, [isReady]);

  if (!audioUrl) {
    return (
      <div className="bg-surface rounded-lg p-4 h-[140px] flex items-center justify-center">
        <p className="text-muted text-sm">No audio loaded</p>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg p-4">
      {label && (
        <p className="text-sm text-muted mb-2">{label}</p>
      )}

      <div className="relative">
        <div ref={containerRef} className="w-full" />

        {/* Silence region overlays */}
        {silenceRegions.length > 0 && duration > 0 && (
          <div className="absolute inset-0 pointer-events-none">
            {silenceRegions.map((region, i) => {
              const left = (region.start / duration) * 100;
              const width = ((region.end - region.start) / duration) * 100;
              return (
                <div
                  key={i}
                  className="absolute top-0 h-full bg-red-500/20 border-l border-r border-red-500/40"
                  style={{ left: `${left}%`, width: `${width}%` }}
                  title={`Silence: ${region.duration.toFixed(2)}s`}
                />
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between mt-3">
        <button
          onClick={togglePlayPause}
          disabled={!isReady}
          className="w-10 h-10 rounded-full bg-accent hover:bg-accent-hover flex items-center justify-center transition-colors disabled:opacity-50"
        >
          {isPlaying ? (
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <div className="text-sm font-mono text-muted">
          {formatDuration(currentTime)} / {formatDuration(duration)}
        </div>
      </div>
    </div>
  );
}
