import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { FavoritesPage } from './pages/FavoritesPage.jsx';
import { FontsPage } from './pages/FontsPage.jsx';
import { ChristmasPlansPage } from './pages/ChristmasPlansPage.jsx';
import { DiscoveryLandingPage } from './pages/DiscoveryLandingPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { LocalAgendasPage } from './pages/LocalAgendasPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { PlanDetailPage } from './pages/PlanDetailPage.jsx';
import { PlansPage } from './pages/PlansPage.jsx';
import { ContactPage, LegalNoticePage, PrivacyPage, StoragePage } from './pages/LegalPages.jsx';
import { WidgetPage } from './pages/WidgetPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="avui" element={<DiscoveryLandingPage type="today" />} />
          <Route path="cap-de-setmana" element={<DiscoveryLandingPage type="weekend" />} />
          <Route path="plans-de-nadal" element={<ChristmasPlansPage />} />
          <Route path="planes-de-navidad" element={<ChristmasPlansPage />} />
          <Route path="plans" element={<PlansPage />} />
          <Route path="plans/:id" element={<PlanDetailPage />} />
          <Route path="preferits" element={<FavoritesPage />} />
          <Route path="favoritos" element={<FavoritesPage />} />
          <Route path="fonts" element={<FontsPage />} />
          <Route path="widget" element={<WidgetPage />} />
          <Route path="agendes-locals" element={<LocalAgendasPage />} />
          <Route path="agendas-locales" element={<LocalAgendasPage />} />
          <Route path="legal" element={<LegalNoticePage />} />
          <Route path="privacitat" element={<PrivacyPage />} />
          <Route path="privacidad" element={<PrivacyPage />} />
          <Route path="emmagatzematge" element={<StoragePage />} />
          <Route path="almacenamiento" element={<StoragePage />} />
          <Route path="contacte" element={<ContactPage />} />
          <Route path="contacto" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
