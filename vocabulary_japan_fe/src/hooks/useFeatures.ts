import { useCallback } from 'react';
import type { Feature } from '@/types/user';
import { useAuth } from './useAuth';

/** Quyền dùng tính năng của người đang đăng nhập (API_CONTRACT.md phụ lục L). */
export function useFeatures() {
  const features = useAuth().user?.features;
  const can = useCallback((feature: Feature) => features?.includes(feature) ?? false, [features]);
  return { can };
}
