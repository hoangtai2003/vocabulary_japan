import type { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError.ts';

/**
 * Bản giao diện thấp nhất còn dùng được với API này (API_CONTRACT.md phụ lục N). Chỉ tăng khi đổi
 * API không tương thích ngược, cùng lúc với CLIENT_VERSION của frontend (src/api/clientVersion.ts).
 */
export const MIN_CLIENT_VERSION = 1;

/**
 * App cài trên điện thoại có thể chạy bản giao diện đã lưu từ lâu. Bản thấp hơn mức tối thiểu → 426
 * CLIENT_OUTDATED để giao diện tự tải bản mới. Thiếu header thì cho qua: thẻ img, audio và curl
 * không gửi được.
 */
export const requireClientVersion =
  (minVersion = MIN_CLIENT_VERSION): RequestHandler =>
  (req, _res, next) => {
    const header = req.get('x-client-version');
    if (header && /^[1-9]\d*$/.test(header) && Number(header) < minVersion) {
      throw new ApiError(
        426,
        'CLIENT_OUTDATED',
        'Bản đang dùng đã quá cũ. App sẽ tải bản mới.',
        undefined,
        { min_version: minVersion },
      );
    }
    next();
  };
