import React, { useState } from 'react';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SalonDataProvider } from './context/SalonDataContext';
import { ConfirmProvider } from './components/ConfirmProvider';
import { Layout, type ManagerTab } from './components/Layout';
import { BarberLogo } from './components/BarberLogo';
import { LoginPage } from './pages/LoginPage';
import { ManagerDashboardPage } from './pages/ManagerDashboardPage';
import { BarbersPage } from './pages/BarbersPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { CreditsPage } from './pages/CreditsPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { SettingsPage } from './pages/SettingsPage';
import { BarberPosPage } from './pages/BarberPosPage';

const AppRouter: React.FC = () => {
  const { profile, loading } = useAuth();
  const { t } = useLanguage();
  const [managerTab, setManagerTab] = useState<ManagerTab>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-4 text-brass text-sm font-semibold">
        <BarberLogo size="lg" animated />
        <span className="lux-wordmark text-xs uppercase tracking-[0.2em] text-ink-3">
          {t('app.loading')}
        </span>
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  if (profile.role === 'coiffeur') {
    return (
      <Layout>
        <div className="lux-page">
          <BarberPosPage />
        </div>
      </Layout>
    );
  }

  return (
    <Layout activeTab={managerTab} onTabChange={setManagerTab}>
      <div key={managerTab} className="lux-page">
        {managerTab === 'dashboard' && <ManagerDashboardPage />}
        {managerTab === 'caisse' && <BarberPosPage />}
        {managerTab === 'barbers' && <BarbersPage />}
        {managerTab === 'expenses' && <ExpensesPage />}
        {managerTab === 'credits' && <CreditsPage />}
        {managerTab === 'appointments' && <AppointmentsPage />}
        {managerTab === 'settings' && <SettingsPage />}
      </div>
    </Layout>
  );
};

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SalonDataProvider>
          <ConfirmProvider>
            <AppRouter />
          </ConfirmProvider>
        </SalonDataProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
