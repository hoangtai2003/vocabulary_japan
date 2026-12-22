import { useMediaQuery } from './useMediaQuery';

/** Đang chạy như app đã cài (BR-258). navigator.standalone dành cho iOS cũ. */
export function useStandalone(): boolean {
  const standalone = useMediaQuery('(display-mode: standalone)');
  return standalone || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
