import { useState } from 'react';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { useUpdateSettings } from '@/hooks/queries/useAccount';
import { useThemeStore } from '@/stores/themeStore';
import { toast } from '@/stores/toastStore';
import {
  DAILY_GOALS,
  KANJI_PROMPTS,
  LISTENING_NEW_PER_DAY,
  NEW_KANJI_PER_DAY,
  type DailyGoal,
  type KanjiPromptSetting,
  type ListeningNewPerDay,
  type NewKanjiPerDay,
  type ThemePreference,
  type UserSettings,
} from '@/types/user';
import { JLPT_LEVELS, type JlptLevel } from '@/types/word';

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Sáng',
  dark: 'Tối',
  system: 'Theo hệ thống',
};

const PROMPT_LABELS: Record<KanjiPromptSetting, string> = {
  random: 'Ngẫu nhiên',
  han_viet: 'Âm Hán Việt',
  meaning: 'Nghĩa',
};

function successMessage<K extends keyof UserSettings>(key: K, value: UserSettings[K]): string {
  if (key === 'daily_goal') return `Đã đặt mục tiêu ${value} từ mới mỗi ngày, áp dụng từ ngày mai.`;
  if (key === 'level') return `Sẽ học từ ${value} từ ngày mai.`;
  if (key === 'new_kanji_per_day') return `Đã đặt ${value} chữ mới mỗi ngày, áp dụng từ ngày mai.`;
  if (key === 'kanji_prompt') return `Đã đổi kiểu đề: ${PROMPT_LABELS[value as KanjiPromptSetting]}.`;
  if (key === 'auto_play_audio') return value ? 'Đã bật tự phát âm khi lật thẻ.' : 'Đã tắt tự phát âm khi lật thẻ.';
  if (key === 'listening_new_per_day') return `Đã đặt ${value} từ nghe mới mỗi ngày.`;
  return `Đã đổi giao diện: ${THEME_LABELS[value as ThemePreference]}.`;
}

/**
 * Số từ mỗi ngày, cấp độ, giao diện. Lưu ngay khi đổi (PUT /me/settings) kèm toast.
 * Lựa chọn hiện ngay (giá trị tạm trong `draft`); lỗi thì quay về giá trị trên server.
 * Giao diện được áp ngay lập tức, không chờ server.
 */
export function StudySettingsForm({ settings }: { settings: UserSettings }) {
  const updateSettings = useUpdateSettings();
  const setThemePreference = useThemeStore((s) => s.setPreference);
  const [draft, setDraft] = useState<Partial<UserSettings>>({});
  const value: UserSettings = { ...settings, ...draft };

  const change = async <K extends keyof UserSettings>(key: K, next: UserSettings[K]) => {
    if (value[key] === next) return;
    const previous = value[key];
    setDraft((d) => ({ ...d, [key]: next }));
    if (key === 'theme') setThemePreference(next as ThemePreference);
    try {
      // mutateAsync thay vì mutate: mỗi lần đổi có try/catch riêng, kể cả khi bấm liên tiếp.
      await updateSettings.mutateAsync({ [key]: next });
      toast.success(successMessage(key, next));
    } catch {
      if (key === 'theme') setThemePreference(previous as ThemePreference);
      toast.error('Chưa lưu được cài đặt. Kiểm tra mạng rồi chọn lại.');
    } finally {
      // Thành công: user trong cache đã có giá trị mới. Lỗi: quay về giá trị của server.
      setDraft((d) => {
        if (d[key] !== next) return d;
        const rest = { ...d };
        delete rest[key];
        return rest;
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <OptionGroup<DailyGoal>
        legend="Số từ mới mỗi ngày"
        name="daily_goal"
        value={value.daily_goal}
        onChange={(goal) => void change('daily_goal', goal)}
        options={DAILY_GOALS.map((goal) => ({
          value: goal,
          label: `${goal} từ`,
          hint: goal === 5 ? 'Nhẹ nhàng' : goal === 10 ? 'Đều đặn' : 'Tăng tốc',
        }))}
      />
      <OptionGroup<JlptLevel>
        legend="Cấp độ học từ mới"
        name="level"
        value={value.level}
        onChange={(level) => void change('level', level)}
        options={JLPT_LEVELS.map((level) => ({ value: level, label: level }))}
      />
      <OptionGroup<NewKanjiPerDay>
        legend="Số chữ Hán mới mỗi ngày"
        name="new_kanji_per_day"
        value={value.new_kanji_per_day}
        onChange={(count) => void change('new_kanji_per_day', count)}
        options={NEW_KANJI_PER_DAY.map((count) => ({ value: count, label: `${count} chữ` }))}
      />
      <OptionGroup<KanjiPromptSetting>
        legend="Kiểu đề khi viết chữ"
        name="kanji_prompt"
        value={value.kanji_prompt}
        onChange={(prompt) => void change('kanji_prompt', prompt)}
        options={KANJI_PROMPTS.map((prompt) => ({ value: prompt, label: PROMPT_LABELS[prompt] }))}
      />
      <OptionGroup<ListeningNewPerDay>
        legend="Số từ mới mỗi ngày ở Luyện nghe"
        name="listening_new_per_day"
        value={value.listening_new_per_day}
        onChange={(count) => void change('listening_new_per_day', count)}
        options={LISTENING_NEW_PER_DAY.map((count) => ({ value: count, label: `${count} từ` }))}
      />
      <OptionGroup<'on' | 'off'>
        legend="Tự phát âm khi lật thẻ"
        name="auto_play_audio"
        columns={2}
        value={value.auto_play_audio ? 'on' : 'off'}
        onChange={(next) => void change('auto_play_audio', next === 'on')}
        options={[
          { value: 'off', label: 'Tắt' },
          { value: 'on', label: 'Bật' },
        ]}
      />
      <OptionGroup<ThemePreference>
        legend="Giao diện"
        name="theme"
        value={value.theme}
        onChange={(theme) => void change('theme', theme)}
        options={(['light', 'dark', 'system'] as const).map((theme) => ({
          value: theme,
          label: THEME_LABELS[theme],
        }))}
      />
      <p className="text-sm text-ink-muted">
        Đổi số từ, số chữ hoặc cấp độ sẽ áp dụng từ ngày mai. Danh sách từ mới hôm nay giữ nguyên. Riêng số từ
        ở Luyện nghe áp dụng ngay.
      </p>
    </div>
  );
}
