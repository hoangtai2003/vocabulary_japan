import { Share, SquarePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { useStandalone } from '@/hooks/useStandalone';
import { useInstallStore } from '@/stores/installStore';
import { currentInstallPlatform } from '@/utils/installPlatform';
import { ProfileSection } from './ProfileSection';

function Step({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-rule-strong">
        {icon}
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Mục Cài app trong Hồ sơ (FR-092). Đang chạy như app đã cài thì không hiện (BR-258). */
export function InstallSection() {
  const standalone = useStandalone();
  const canPrompt = useInstallStore((s) => s.promptEvent !== null);
  const installed = useInstallStore((s) => s.installed);
  const install = useInstallStore((s) => s.install);
  if (standalone) return null;

  const platform = currentInstallPlatform();
  let content;
  if (installed) {
    content = <p>Đã cài xong. Mở Sổ luyện chữ từ biểu tượng trên màn hình chính.</p>;
  } else if (canPrompt) {
    content = <Button onClick={() => void install()}>Cài app</Button>;
  } else if (platform === 'ios-safari') {
    content = (
      <>
        <ol className="flex flex-col gap-3">
          <Step icon={<Share aria-hidden="true" className="size-6" />}>
            1. Bấm <strong className="font-semibold">Chia sẻ</strong> trên thanh công cụ của Safari. Không thấy nút này
            thì bấm nút ba chấm trước.
          </Step>
          <Step icon={<SquarePlus aria-hidden="true" className="size-6" />}>
            2. Chọn <strong className="font-semibold">Thêm vào MH chính</strong>.
          </Step>
        </ol>
        <p className="mt-3 text-sm text-ink-muted">Lần đầu mở app đã cài, bạn cần đăng nhập lại một lần.</p>
      </>
    );
  } else if (platform === 'chromium') {
    // Đã cài rồi, hoặc vừa bấm Để sau: trình duyệt không cho mở hộp cài từ trang nữa.
    content = (
      <p>
        Mở menu của trình duyệt rồi chọn <strong className="font-semibold">Cài đặt ứng dụng</strong>. Nếu đã cài, mở
        Sổ luyện chữ từ biểu tượng trên máy.
      </p>
    );
  } else {
    content = <p>Để cài app, mở trang này bằng Chrome trên Android hoặc Safari trên iPhone.</p>;
  }

  return (
    <ProfileSection title="Cài app" description="Mở Sổ luyện chữ từ màn hình chính, không có thanh địa chỉ.">
      {content}
    </ProfileSection>
  );
}
