import { Navigate, useLocation, useParams } from 'react-router';
import {
  AppRoute,
  contentListPath,
  DEFAULT_CONTENT_TYPE,
  parseBlockNumber,
  parseContentEditorState,
  parseContentSlug,
  parseEditorParams,
  parseSettingsSection,
  resolveLegacyHaravanLink,
  settingsPath,
} from '@/client/app/routes';
import { AboutTab } from '@/client/components/AboutTab';
import { FoxThemePage } from '@/client/pages/FoxThemePage';
import { PlanPage } from '@/client/pages/PlanPage';
import { usePlan } from '@/client/stores/planStore';
import { SettingsTab } from '@/client/components/settings/SettingsTab';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { ContentListPage } from '@/client/pages/ContentListPage';
import { HistoryPage } from '@/client/pages/HistoryPage';
import { MainPage } from '@/client/pages/MainPage';
import { useMerchant } from '@/client/stores/merchantStore';
import type { ContentType } from '@/shared/constants/contentType';

export function LegacyLinkRedirect() {
  const { search } = useLocation();
  return <Navigate to={resolveLegacyHaravanLink(search)} replace />;
}

export function CarriedRedirect({ path }: { path: string }) {
  const { toLocation } = useCarriedNavigation();
  return <Navigate to={toLocation(path)} replace />;
}

export function ContentListRoute() {
  const { type } = useParams();
  const contentType = parseContentSlug(type);
  if (!contentType) return <CarriedRedirect path={contentListPath(DEFAULT_CONTENT_TYPE)} />;
  return <ContentListPage contentType={contentType} />;
}

export function ContentEditorRoute({ type }: { type: ContentType }) {
  const params = useParams();
  const { search, state } = useLocation();
  const { shop_domain: shopDomain } = useMerchant();
  const target = parseEditorParams(type, params);
  if (!target) return <CarriedRedirect path={contentListPath(type)} />;
  return (
    <div className="h-full bg-surface text-on-surface">
      <MainPage
        key={`${target.type}:${target.blogId ?? ''}:${target.id}`}
        shopDomain={shopDomain ?? null}
        contentType={type}
        target={target}
        initialBlockNumber={parseBlockNumber(search)}
        editorState={parseContentEditorState(state)}
      />
    </div>
  );
}

export function HistoryRoute() {
  return (
    <div className="h-full">
      <HistoryPage />
    </div>
  );
}

export function SettingsRoute() {
  const { tab } = useParams();
  const { go } = useCarriedNavigation();
  const section = parseSettingsSection(tab);
  if (!section) return <CarriedRedirect path={settingsPath()} />;
  return (
    <div className="h-full">
      <SettingsTab
        section={section}
        onSectionChange={(next) => go(settingsPath(next))}
        onBackToContent={() => go(contentListPath(DEFAULT_CONTENT_TYPE))}
      />
    </div>
  );
}

export function PlanRoute() {
  const { plan, loading } = usePlan();
  if (!loading && plan && !plan.enforced) return <CarriedRedirect path={AppRoute.Dashboard} />;
  return <PlanPage />;
}

export function FoxThemeRoute() {
  return (
    <div className="h-full overflow-y-auto">
      <FoxThemePage />
    </div>
  );
}

export function AboutRoute() {
  return (
    <div className="h-full overflow-y-auto">
      <AboutTab />
    </div>
  );
}
