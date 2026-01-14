import { getFFmpeg } from "./ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { SilenceRegion } from "@/types/audio";

export async function trimSilence(
  audioFile: File,
  silenceRegions: SilenceRegion[],
  targetGapDuration: number,
  onProgress?: (progress: number, message: string) => void
): Promise<Blob> {
  const ffmpeg = await getFFmpeg();

  onProgress?.(0, "Preparing audio...");

  const inputName = "input" + getExtension(audioFile.name);
  const outputName = "output.mp3";

  await ffmpeg.writeFile(inputName, await fetchFile(audioFile));

  // Get audio duration
  let duration = 0;
  ffmpeg.on("log", ({ message }) => {
    const durationMatch = message.match(/Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/);
    if (durationMatch) {
      const hours = parseInt(durationMatch[1]);
      const minutes = parseInt(durationMatch[2]);
      const seconds = parseInt(durationMatch[3]);
      duration = hours * 3600 + minutes * 60 + seconds;
    }
  });

  // If no silence regions or they're already short enough, just copy
  const regionsToTrim = silenceRegions.filter(r => r.duration > targetGapDuration);

  if (regionsToTrim.length === 0) {
    onProgress?.(50, "No silence regions to trim...");
    await ffmpeg.exec(["-i", inputName, "-c:a", "libmp3lame", "-q:a", "2", outputName]);
    const data = await ffmpeg.readFile(outputName) as Uint8Array;
    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(outputName);
    return new Blob([new Uint8Array(data)], { type: "audio/mp3" });
  }

  onProgress?.(20, "Building trim filter...");

  // Build the filter complex to trim silence
  // Strategy: Keep audio segments between silences, but with shortened gaps
  const segments: { start: number; end: number }[] = [];
  let lastEnd = 0;

  for (const region of regionsToTrim) {
    // Add segment before this silence
    if (region.start > lastEnd) {
      segments.push({ start: lastEnd, end: region.start });
    }
    // Add shortened silence (just the target duration from the middle)
    const silenceMid = (region.start + region.end) / 2;
    const halfTarget = targetGapDuration / 2;
    segments.push({
      start: silenceMid - halfTarget,
      end: silenceMid + halfTarget,
    });
    lastEnd = region.end;
  }

  // Add final segment after last silence
  segments.push({ start: lastEnd, end: 999999 }); // Large number to get to end

  onProgress?.(40, "Processing audio segments...");

  // Build filter complex
  const filterParts: string[] = [];
  const concatInputs: string[] = [];

  segments.forEach((seg, i) => {
    filterParts.push(`[0:a]atrim=start=${seg.start}:end=${seg.end},asetpts=PTS-STARTPTS[a${i}]`);
    concatInputs.push(`[a${i}]`);
  });

  const filterComplex = filterParts.join(";") +
    `;${concatInputs.join("")}concat=n=${segments.length}:v=0:a=1[out]`;

  onProgress?.(60, "Applying filter...");

  await ffmpeg.exec([
    "-i", inputName,
    "-filter_complex", filterComplex,
    "-map", "[out]",
    "-c:a", "libmp3lame",
    "-q:a", "2",
    outputName
  ]);

  onProgress?.(90, "Finalizing...");

  const data = await ffmpeg.readFile(outputName) as Uint8Array;

  // Clean up
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  onProgress?.(100, "Done!");

  return new Blob([new Uint8Array(data)], { type: "audio/mp3" });
}

function getExtension(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "mp3") return ".mp3";
  if (ext === "wav") return ".wav";
  if (ext === "m4a") return ".m4a";
  if (ext === "ogg") return ".ogg";
  if (ext === "webm") return ".webm";
  return ".mp3";
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
