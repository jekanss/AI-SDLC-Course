import { Route, Routes } from "react-router";
import { ContactPage, ContactsPage } from "@/features/crm/contacts";
import { DashboardPage } from "@/features/crm/dashboard";
import { DealPage, DealsPage } from "@/features/crm/deals";
import { OrganizationPage, OrganizationsPage } from "@/features/crm/organizations";
import { PipelinePage } from "@/features/crm/pipeline";
import { AppShell } from "./frame/AppShell";
import { NotFound } from "./NotFound";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="deals" element={<DealsPage />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
