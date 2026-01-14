import { getFFmpeg } from "./ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { SilenceRegion } from "@/types/audio";

export async function detectSilence(
  audioFile: File,
  threshold: number = -30,
  minDuration: number = 0.5,
  onProgress?: (message: string) => void
): Promise<SilenceRegion[]> {
  const ffmpeg = await getFFmpeg();

  onProgress?.("Loading audio file...");

  const inputName = "input" + getExtension(audioFile.name);
  await ffmpeg.writeFile(inputName, await fetchFile(audioFile));

  const silenceRegions: SilenceRegion[] = [];
  let currentStart: number | null = null;

  ffmpeg.on("log", ({ message }) => {
    // Parse silence detection output
    // Format: [silencedetect @ 0x...] silence_start: 1.234
    // Format: [silencedetect @ 0x...] silence_end: 2.345 | silence_duration: 1.111

    const startMatch = message.match(/silence_start:\s*([\d.]+)/);
    const endMatch = message.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);

    if (startMatch) {
      currentStart = parseFloat(startMatch[1]);
    }

    if (endMatch && currentStart !== null) {
      const end = parseFloat(endMatch[1]);
      const duration = parseFloat(endMatch[2]);

      silenceRegions.push({
        start: currentStart,
        end,
        duration,
      });
      currentStart = null;
    }
  });

  onProgress?.("Detecting silence regions...");

  // Run silence detection
  await ffmpeg.exec([
    "-i", inputName,
    "-af", `silencedetect=noise=${threshold}dB:d=${minDuration}`,
    "-f", "null",
    "-"
  ]);

  // Clean up
  await ffmpeg.deleteFile(inputName);

  return silenceRegions;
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
