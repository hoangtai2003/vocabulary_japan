import { Outlet } from 'react-router-dom';
import { useFeatures } from '@/hooks/useFeatures';
import FeatureDisabledPage from '@/pages/FeatureDisabledPage';
import type { Feature } from '@/types/user';

/**
 * Nhóm quyền không có tính năng này thì hiện trang báo (vẫn trong layout) và không tải gì của trang
 * thật. Quyền bị tắt khi đang mở trang: API trả FEATURE_DISABLED, AuthProvider tải lại quyền và
 * route này tự chuyển sang trang báo.
 */
export function FeatureRoute({ feature }: { feature: Feature }) {
  const { can } = useFeatures();
  return can(feature) ? <Outlet /> : <FeatureDisabledPage />;
}
