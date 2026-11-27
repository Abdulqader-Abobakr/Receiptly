import { HashRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { I18nProvider, useI18n } from '@/i18n/I18nProvider';
import { ThemeProvider, useTheme } from '@/hooks/useTheme';
import { DashboardPage } from '@/pages/DashboardPage';
import { ReceiptsPage } from '@/pages/ReceiptsPage';
import { ReceiptEditorPage } from '@/pages/ReceiptEditorPage';
import { ReceiptDetailPage } from '@/pages/ReceiptDetailPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

function ThemedToaster() {
  const { resolved } = useTheme();
  const { dir } = useI18n();
  return <Toaster theme={resolved} dir={dir} position={dir === 'rtl' ? 'bottom-left' : 'bottom-right'} richColors closeButton />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="receipts" element={<ReceiptsPage />} />
        <Route path="receipts/new" element={<ReceiptEditorPage />} />
        <Route path="receipts/:id" element={<ReceiptDetailPage />} />
        <Route path="receipts/:id/edit" element={<ReceiptEditorPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
          <ThemedToaster />
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
