import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pagination } from '../components/Pagination.jsx';
import { PlanList } from '../components/PlanList.jsx';
import { ActiveFilters } from '../components/ActiveFilters.jsx';
import { FiltersPanel } from '../components/FiltersPanel.jsx';
import { Seo } from '../components/Seo.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx';
import { api } from '../services/api.js';
import { trackCollectionView } from '../services/analytics.js';
import { christmasSeasonAt, CHRISTMAS_THEME } from '../../../shared/seasons/christmasSeason.js';
import { readLocationPreference, saveLocationPreference } from '../utils/locationPreference.js';
import { createPlansSearch, filtersFromSearchParams } from '../utils/search.js';
import { christmasPath } from '../config/christmas.js';
import { contentLanguage, uiLanguage } from '../utils/language.js';

const FILTER_KEYS = ['q', 'province', 'comarca', 'municipality', 'category', 'free'];

function filtersFromParams(searchParams) {
  const parsed = filtersFromSearchParams(searchParams);
  return Object.fromEntries(FILTER_KEYS.filter((key) => parsed[key]).map((key) => [key, parsed[key]]));
}

// Seasonal page (1 December - 6 January). Outside the season it sends visitors to the full listing.
export function ChristmasPlansPage({ now }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState({ status: 'loading', plans: [], pagination: null });
  const [reloadKey, setReloadKey] = useState(0);
  const tracked = useRef(false);
  const language = uiLanguage(i18n);
  const season = useMemo(() => christmasSeasonAt(now || new Date()), [now]);
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams.toString()]);
  const filtersKey = JSON.stringify(filters);
  const requestedPage = Number(searchParams.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 200 ? requestedPage : 1;
  const queryVariant = searchParams.size > 0;
  const path = christmasPath(language);

  useEffect(() => {
    if (!season.active || tracked.current) return;
    tracked.current = true;
    trackCollectionView({ collection: 'nadal', language });
  }, [season.active]);

  useEffect(() => {
    if (!season.active) return undefined;
    let active = true;
    setState((current) => ({ ...current, status: 'loading' }));
    api.getPlans({
      ...filters, theme: CHRISTMAS_THEME, dateFrom: season.dateFrom, dateTo: season.dateTo,
      sort: 'date', page, limit: 24, lang: contentLanguage(language),
    })
      .then((payload) => active && setState({ status: 'success', plans: payload.data, pagination: payload.pagination }))
      .catch(() => active && setState({ status: 'error', plans: [], pagination: null }));
    return () => { active = false; };
  }, [season.active, season.dateFrom, season.dateTo, filtersKey, page, language, reloadKey]);

  const applyFilters = useCallback((nextFilters) => {
    const safeFilters = Object.fromEntries(FILTER_KEYS.filter((key) => nextFilters[key]).map((key) => [key, nextFilters[key]]));
    const query = createPlansSearch(safeFilters);
    navigate(query ? `${path}?${query}` : path, { replace: true });
  }, [path, navigate]);
  const removeFilter = (key) => {
    const next = { ...filters };
    if (key.startsWith('category:')) {
      const category = key.slice('category:'.length);
      next.category = (next.category || '').split(',').filter((value) => value !== category).join(',');
    } else delete next[key];
    if (['province', 'comarca', 'municipality'].includes(key)) {
      const preference = readLocationPreference();
      delete preference[key];
      saveLocationPreference(preference);
    }
    applyFilters(next);
  };

  if (!season.active) return <Navigate to="/plans" replace />;

  return <><Seo
    title={t('seo.christmasTitle')}
    description={t('seo.christmasDescription')}
    canonicalPath={queryVariant ? null : '/plans-de-nadal'}
    robots={queryVariant ? 'noindex,follow' : 'index,follow'}
  />
  <section className="page-section discovery-landing-page discovery-page is-christmas">
    <div className="container">
      <header className="page-heading">
        <p className="eyebrow dark">{t('christmas.eyebrow')}</p>
        <h1>{t('christmas.title')}</h1>
        <p>{t('christmas.intro')}</p>
      </header>
      <FiltersPanel initialFilters={filters} onSearch={applyFilters} hideDateSection />
      <ActiveFilters filters={filters} onRemove={removeFilter} onClear={() => { saveLocationPreference({}); applyFilters({}); }} />
      {state.status === 'loading' && <LoadingState />}
      {state.status === 'error' && <ErrorState onRetry={() => setReloadKey((value) => value + 1)} />}
      {state.status === 'success' && state.plans.length === 0 && <EmptyState />}
      {state.status === 'success' && state.plans.length > 0 && <PlanList plans={state.plans} />}
      {state.status === 'success' && state.plans.length > 0 && <Pagination pagination={state.pagination} />}
    </div>
  </section></>;
}
