import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import ReiseverwaltungPage from '@/pages/ReiseverwaltungPage';
import BudgetkategorienPage from '@/pages/BudgetkategorienPage';
import AusgabenerfassungPage from '@/pages/AusgabenerfassungPage';
import PublicFormReiseverwaltung from '@/pages/public/PublicForm_Reiseverwaltung';
import PublicFormBudgetkategorien from '@/pages/public/PublicForm_Budgetkategorien';
import PublicFormAusgabenerfassung from '@/pages/public/PublicForm_Ausgabenerfassung';
// <public:imports>
// </public:imports>
// <custom:imports>
const ReisePlanenPage = lazy(() => import('@/pages/intents/ReisePlanenPage'));
const AusgabenErfassenPage = lazy(() => import('@/pages/intents/AusgabenErfassenPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a04691e3d07716c6a3b4879" element={<PublicFormReiseverwaltung />} />
              <Route path="public/6a046927c3e0d03c809f48ca" element={<PublicFormBudgetkategorien />} />
              <Route path="public/6a046928777675df31e758b6" element={<PublicFormAusgabenerfassung />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="reiseverwaltung" element={<ReiseverwaltungPage />} />
                <Route path="budgetkategorien" element={<BudgetkategorienPage />} />
                <Route path="ausgabenerfassung" element={<AusgabenerfassungPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/reise-planen" element={<Suspense fallback={null}><ReisePlanenPage /></Suspense>} />
                <Route path="intents/ausgaben-erfassen" element={<Suspense fallback={null}><AusgabenErfassenPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
