import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/packages/ui';
import { OrgProvider } from '@/src/context/OrgContext';
import { DashboardShell } from '@/src/shells/DashboardShell';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { ClientsPage } from '@/src/pages/ClientsPage';
import { ClientDetailPage } from '@/src/pages/ClientDetailPage';
import { TemplatesPage } from '@/src/pages/TemplatesPage';
import { TemplateEditorPage } from '@/src/pages/TemplateEditorPage';
import { EngagementDetailPage } from '@/src/pages/EngagementDetailPage';
import { EngagementsPage } from '@/src/pages/EngagementsPage';
import { RequestsPage } from '@/src/pages/RequestsPage';
import { RetainersPage } from '@/src/pages/RetainersPage';
import { ReportsPage } from '@/src/pages/ReportsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { PublicPortalPage } from '@/src/pages/PublicPortalPage';
import { LandingPage } from '@/src/pages/LandingPage';
import { NotFoundPage } from '@/src/pages/NotFoundPage';

export default function App() {
  return (
    <ToastProvider>
      <OrgProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            {/* Dashboard Routes */}
            <Route path="/app" element={<DashboardShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="clients/:id" element={<ClientDetailPage />} />
              <Route path="engagements" element={<EngagementsPage />} />
              <Route path="engagements/:id" element={<EngagementDetailPage />} />
              <Route path="requests" element={<RequestsPage />} />
              <Route path="retainers" element={<RetainersPage />} />
              <Route path="templates" element={<TemplatesPage />} />
              <Route path="templates/:id" element={<TemplateEditorPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Public Client Portal Route */}
            <Route path="/p/:token" element={<PublicPortalPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </BrowserRouter>
      </OrgProvider>
    </ToastProvider>
  );
}
