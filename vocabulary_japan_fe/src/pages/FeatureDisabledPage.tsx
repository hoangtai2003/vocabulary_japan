import { Link } from 'react-router-dom';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { GenkoMark } from '@/components/ui/GenkoMark';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/** Tính năng chưa mở cho nhóm quyền của người học (FR-084). Không nhắc tới nhóm khác. */
export default function FeatureDisabledPage() {
  useDocumentTitle('Chưa được dùng tính năng này');
  return (
    <div className="flex flex-col items-center gap-5 py-12 text-center">
      <GenkoMark char="閉" />
      <div className="max-w-sm">
        <h1 className="text-2xl">Tính năng chưa mở</h1>
        <p className="mt-2 text-ink-muted">
          Tài khoản của bạn chưa được dùng tính năng này. Liên hệ quản trị viên nếu cần.
        </p>
      </div>
      <Link to="/" className={buttonClasses()}>
        Về Hôm nay
      </Link>
    </div>
  );
}
