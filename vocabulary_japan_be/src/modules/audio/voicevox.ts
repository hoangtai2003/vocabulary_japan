import { spawn } from 'node:child_process';
import { env } from '../../config/env.ts';

/** Lỗi có thông báo tiếng Việt, hiện thẳng cho admin ở cột lý do. */
export class AudioError extends Error {}

const TIMEOUT_MS = 30_000;

async function callEngine(path: string, params: Record<string, string>, body?: string) {
  const url = new URL(path, env.VOICEVOX_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new AudioError('VOICEVOX không trả lời');
  }
  if (!response.ok) throw new AudioError(`VOICEVOX báo lỗi ${response.status}`);
  return response;
}

/** WAV → MP3 mono bằng ffmpeg, đọc và ghi qua pipe nên không cần file tạm. */
function toMp3(wav: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const args = ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '4', '-f', 'mp3', 'pipe:1'];
    const child = spawn(env.FFMPEG_PATH, args, { stdio: ['pipe', 'pipe', 'ignore'], timeout: TIMEOUT_MS });
    const chunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', () => reject(new AudioError('Không chạy được ffmpeg để đổi sang MP3')));
    child.on('close', (code) => {
      const mp3 = Buffer.concat(chunks);
      if (code === 0 && mp3.length > 0) resolve(mp3);
      else reject(new AudioError('ffmpeg không đổi được file sang MP3'));
    });
    // ffmpeg thoát sớm thì ghi vào stdin lỗi EPIPE; kết quả đã có ở sự kiện close.
    child.stdin.on('error', () => undefined);
    child.stdin.end(wav);
  });
}

/** Tạo MP3 cho một cách đọc bằng giọng đang cấu hình (đặc tả mục 1.1, bước 3 và 4). */
export async function synthesize(text: string): Promise<Buffer> {
  const speaker = String(env.VOICEVOX_SPEAKER);
  try {
    const query = await (await callEngine('/audio_query', { text, speaker })).text();
    const wav = await (await callEngine('/synthesis', { speaker }, query)).arrayBuffer();
    return await toMp3(Buffer.from(wav));
  } catch (error) {
    // Đứt kết nối giữa chừng khi đang đọc body.
    throw error instanceof AudioError ? error : new AudioError('VOICEVOX không trả lời');
  }
}
