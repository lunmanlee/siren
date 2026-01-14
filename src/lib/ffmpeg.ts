import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

let ffmpeg: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

export async function getFFmpeg(): Promise<FFmpeg> {
  // Return existing loaded instance
  if (ffmpeg && ffmpeg.loaded) {
    return ffmpeg;
  }

  // Return in-progress load
  if (loadPromise) {
    return loadPromise;
  }

  // Start new load
  loadPromise = loadFFmpeg();
  return loadPromise;
}

async function loadFFmpeg(): Promise<FFmpeg> {
  try {
    ffmpeg = new FFmpeg();

    // Use unpkg CDN for ffmpeg core files
    const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";

    const coreURL = await toBlobURL(
      `${baseURL}/ffmpeg-core.js`,
      "text/javascript"
    );
    const wasmURL = await toBlobURL(
      `${baseURL}/ffmpeg-core.wasm`,
      "application/wasm"
    );

    await ffmpeg.load({
      coreURL,
      wasmURL,
    });

    return ffmpeg;
  } catch (error) {
    // Reset state on error so retry is possible
    ffmpeg = null;
    loadPromise = null;
    throw error;
  }
}

export function isFFmpegLoaded(): boolean {
  return ffmpeg !== null && ffmpeg.loaded;
}
