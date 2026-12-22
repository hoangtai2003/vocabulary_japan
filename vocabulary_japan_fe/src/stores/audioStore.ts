import { create } from 'zustand';
import { API_URL } from '@/api/env';

export const SLOW_RATE = 0.75;
/** Phím tắt nghe lại ở Học, Ôn tập và Luyện nghe (BR-257): R, thường hoặc hoa. */
export const REPLAY_KEY = ['r', 'R'];

interface AudioState {
  /** Âm thanh đang tải, đang phát hoặc vừa lỗi */
  url: string | null;
  status: 'idle' | 'playing' | 'error';
}

export const useAudioStore = create<AudioState>(() => ({ url: null, status: 'idle' }));

/**
 * Cả app dùng một thẻ audio, nên chỉ có một âm thanh phát tại một thời điểm (BR-242): phát cái mới
 * là dừng cái đang phát, bấm lại cùng một loa thì phát lại từ đầu.
 */
let player: HTMLAudioElement | null = null;

function getPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.addEventListener('ended', () => useAudioStore.setState({ status: 'idle' }));
  }
  return player;
}

/** Phát âm thanh; nghe chậm là cùng file ở tốc độ 0,75. `url` là audio_url của API. */
export function playAudio(url: string, rate = 1): void {
  const audio = getPlayer();
  const failed = useAudioStore.getState().status === 'error';
  const src = new URL(`${API_URL}${url}`, window.location.origin).href;
  audio.pause();
  // Đặt lại src khi đổi từ hoặc lần trước lỗi, để trình duyệt tải lại file (FR-088 E2).
  if (audio.src !== src || failed) audio.src = src;
  else audio.currentTime = 0;
  // Tải file mới thì playbackRate trở về defaultPlaybackRate, nên phải đặt cả hai.
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  useAudioStore.setState({ url, status: 'playing' });

  audio.play().catch((error: unknown) => {
    // AbortError: đã chuyển sang âm thanh khác hoặc đã dừng.
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (useAudioStore.getState().url !== url) return;
    // NotAllowedError: trình duyệt chặn tự phát, học viên bấm loa là nghe được.
    const blocked = error instanceof DOMException && error.name === 'NotAllowedError';
    useAudioStore.setState({ status: blocked ? 'idle' : 'error' });
  });
}

export function stopAudio(): void {
  player?.pause();
  useAudioStore.setState({ url: null, status: 'idle' });
}
