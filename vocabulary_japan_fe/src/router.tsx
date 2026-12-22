import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { AdminRoute } from './components/auth/AdminRoute';
import { FeatureRoute } from './components/auth/FeatureRoute';
import { GuestRoute } from './components/auth/GuestRoute';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout, type RouteHandle } from './components/layout/AppLayout';
import { RouteError } from './components/layout/RouteError';
import { FullPageLoader } from './components/ui/FullPageLoader';

type PageModule = { default: ComponentType };

/** Lazy load từng trang: mỗi trang là một chunk riêng, tải khi điều hướng tới. */
const page = (load: () => Promise<PageModule>) => async () => ({
  Component: (await load()).default,
});

export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteError />,
    // Hiện trong lúc tải mã của trang đầu tiên (lazy), để không bị trang trắng.
    HydrateFallback: FullPageLoader,
    children: [
      {
        element: <GuestRoute />,
        children: [
          { path: 'dang-nhap', lazy: page(() => import('./pages/LoginPage')) },
          { path: 'dang-ky', lazy: page(() => import('./pages/RegisterPage')) },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          // Toàn màn hình, ẩn thanh điều hướng chính để tập trung (SRS 2.0, mục 5.1).
          { path: 'de-thi/lam/:attemptId', lazy: page(() => import('./pages/ExamRunPage')) },
          {
            element: <AdminRoute />,
            children: [
              { path: 'quan-tri/de-thi/:examId/xem-truoc', lazy: page(() => import('./pages/AdminExamPreviewPage')) },
            ],
          },
          {
            element: <AppLayout />,
            children: [
              { index: true, lazy: page(() => import('./pages/TodayPage')) },
              // Trang của tính năng theo nhóm quyền (phụ lục L).
              {
                element: <FeatureRoute feature="flashcards" />,
                children: [
                  { path: 'hoc', lazy: page(() => import('./pages/LearnPage')) },
                  { path: 'on-tap', lazy: page(() => import('./pages/ReviewPage')) },
                ],
              },
              {
                element: <FeatureRoute feature="writing" />,
                children: [
                  { path: 'viet-chu', lazy: page(() => import('./pages/WritingPage')) },
                ],
              },
              {
                element: <FeatureRoute feature="listening" />,
                children: [
                  { path: 'luyen-nghe', lazy: page(() => import('./pages/ListeningPage')) },
                ],
              },
              {
                element: <FeatureRoute feature="quiz" />,
                children: [
                  { path: 'quiz', lazy: page(() => import('./pages/QuizPage')) },
                ],
              },
              // Luyện đề JLPT (SRS 2.0, mục 5.1)
              // Kết quả (và màn hình làm bài ở trên) không bọc FeatureRoute: người mất quyền vẫn xem được kết
              // quả vừa nộp, server quyết định theo từng lượt.
              {
                path: 'de-thi/ket-qua/:attemptId',
                lazy: page(() => import('./pages/ExamResultPage')),
                handle: { wide: true } satisfies RouteHandle,
              },
              {
                element: <FeatureRoute feature="exams" />,
                children: [
                  { path: 'de-thi', lazy: page(() => import('./pages/ExamListPage')) },
                  { path: 'de-thi/lam-lai', lazy: page(() => import('./pages/WrongQuestionsPage')) },
                  {
                    path: 'de-thi/:examId',
                    lazy: page(() => import('./pages/ExamDetailPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                ],
              },
              {
                element: <FeatureRoute feature="dictionary" />,
                children: [
                  {
                    path: 'tu-vung',
                    lazy: page(() => import('./pages/WordsPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                ],
              },
              { path: 'tien-do', lazy: page(() => import('./pages/ProgressPage')) },
              { path: 'ho-so', lazy: page(() => import('./pages/ProfilePage')) },
              { path: 'them', lazy: page(() => import('./pages/MorePage')) },
              {
                element: <AdminRoute />,
                children: [
                  {
                    path: 'quan-tri',
                    lazy: page(() => import('./pages/AdminPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/de-thi',
                    lazy: page(() => import('./pages/AdminExamsPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/de-thi/nhap',
                    lazy: page(() => import('./pages/AdminExamImportPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/de-thi/:examId',
                    lazy: page(() => import('./pages/AdminExamEditorPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/am-thanh',
                    lazy: page(() => import('./pages/AdminAudioPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/nguoi-dung',
                    lazy: page(() => import('./pages/AdminUsersPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/nguoi-dung/nhom-quyen',
                    lazy: page(() => import('./pages/AdminGroupsPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                  {
                    path: 'quan-tri/nguoi-dung/:userId',
                    lazy: page(() => import('./pages/AdminUserDetailPage')),
                    handle: { wide: true } satisfies RouteHandle,
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', lazy: page(() => import('./pages/NotFoundPage')) },
    ],
  },
];

/** Bật sẵn hành vi của React Router v7 (và tắt cảnh báo future flag trên console). */
export const ROUTER_FUTURE = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_partialHydration: true,
  v7_skipActionErrorRevalidation: true,
} as const;

export function createAppRouter() {
  return createBrowserRouter(routes, { future: ROUTER_FUTURE });
}
