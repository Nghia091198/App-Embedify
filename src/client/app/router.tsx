import { createBrowserRouter } from 'react-router';
import { AppRoute, contentListPath, DEFAULT_CONTENT_TYPE, settingsPath } from '@/client/app/routes';
import {
  AboutRoute,
  CarriedRedirect,
  ContentEditorRoute,
  ContentListRoute,
  FoxThemeRoute,
  HistoryRoute,
  LegacyLinkRedirect,
  PlanRoute,
  SettingsRoute,
} from '@/client/app/routeElements';
import { AppShell } from '@/client/components/layout/AppShell';
import { DashboardPage } from '@/client/pages/DashboardPage';
import { EventLogPage } from '@/client/pages/EventLogPage';
import { ContentType } from '@/shared/constants/contentType';

export const router = createBrowserRouter([
  { path: AppRoute.Root, element: <LegacyLinkRedirect /> },
  {
    element: <AppShell />,
    children: [
      { path: AppRoute.Dashboard, element: <DashboardPage /> },
      { path: AppRoute.DashboardEvents, element: <EventLogPage /> },
      { path: AppRoute.Content, element: <CarriedRedirect path={contentListPath(DEFAULT_CONTENT_TYPE)} /> },
      { path: AppRoute.ContentList, element: <ContentListRoute /> },
      { path: AppRoute.ContentArticle, element: <ContentEditorRoute type={ContentType.Article} /> },
      { path: AppRoute.ContentPage, element: <ContentEditorRoute type={ContentType.Page} /> },
      { path: AppRoute.ContentProduct, element: <ContentEditorRoute type={ContentType.Product} /> },
      { path: AppRoute.History, element: <HistoryRoute /> },
      { path: AppRoute.Settings, element: <CarriedRedirect path={settingsPath()} /> },
      { path: AppRoute.SettingsSection, element: <SettingsRoute /> },
      { path: AppRoute.FoxTheme, element: <FoxThemeRoute /> },
      { path: AppRoute.About, element: <AboutRoute /> },
      { path: AppRoute.Plan, element: <PlanRoute /> },
    ],
  },
  { path: '*', element: <CarriedRedirect path={AppRoute.Dashboard} /> },
]);
