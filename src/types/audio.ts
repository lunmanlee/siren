export interface SilenceRegion {
  start: number;
  end: number;
  duration: number;
}

export interface AudioProcessingSettings {
  silenceThreshold: number; // dB, e.g., -30
  minSilenceDuration: number; // seconds, minimum silence to detect
  targetGapDuration: number; // seconds, what to reduce silence to
}

export interface ProcessingProgress {
  stage: 'idle' | 'loading' | 'detecting' | 'processing' | 'done' | 'error';
  progress: number; // 0-100
  message: string;
}

export interface AudioFile {
  file: File;
  url: string;
  duration: number;
  name: string;
}
