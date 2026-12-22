import type { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError.ts';
import { featuresOf, type Feature } from '../utils/features.ts';
import { currentUser } from './requireAuth.ts';

export const featureDisabled = (feature: Feature) =>
  new ApiError(
    403,
    'FEATURE_DISABLED',
    'Tài khoản của bạn chưa được dùng tính năng này. Liên hệ quản trị viên nếu cần.',
    undefined,
    { feature },
  );

/**
 * Đặt sau requireAuth: nhóm của người dùng không có quyền → 403 FEATURE_DISABLED. Nhóm được đọc lại
 * từ database ở mỗi request (requireAuth), nên admin đổi quyền là có hiệu lực ở request kế tiếp.
 */
export const requireFeature =
  (feature: Feature): RequestHandler =>
  (req, _res, next) => {
    if (!featuresOf(currentUser(req).user).includes(feature)) throw featureDisabled(feature);
    next();
  };
