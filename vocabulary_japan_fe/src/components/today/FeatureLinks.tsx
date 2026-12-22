import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { OTHER_STUDY_ITEMS, NAV_PROGRESS } from '@/components/layout/navItems';
import { useFeatures } from '@/hooks/useFeatures';

/** Hôm nay của người không có flashcard: lối vào các tính năng còn lại, hoặc Tiến độ nếu không có gì. */
export function FeatureLinks() {
  const { can } = useFeatures();
  const allowed = OTHER_STUDY_ITEMS.filter((item) => !item.feature || can(item.feature));
  const items = allowed.length > 0 ? allowed : [NAV_PROGRESS];
  return (
    <ul className="border-t border-rule">
      {items.map((item) => (
        <li key={item.to} className="border-b border-rule">
          <Link
            to={item.to}
            className="flex min-h-14 items-center gap-4 rounded-[var(--radius-control)] px-1 hover:bg-ink/5"
          >
            <item.icon aria-hidden="true" className="size-5 text-ink-muted" />
            <span className="flex-1">{item.label}</span>
            <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
