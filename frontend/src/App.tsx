import { BrowserRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { ButtonLink, EmptyState } from './components/ui'
import { AuthPage } from './pages/AuthPage'
import { CatalogPage } from './pages/CatalogPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { ItemDetailPage } from './pages/ItemDetailPage'
import { ItemFormPage } from './pages/ItemFormPage'
import { MyItemsPage } from './pages/MyItemsPage'
import { OrdersPage } from './pages/OrdersPage'
import { PaymentResultPage } from './pages/PaymentResultPage'
import { ProfilePage } from './pages/ProfilePage'

function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState title="Stránka neexistuje">
        <ButtonLink to="/" variant="outline">Späť do katalógu</ButtonLink>
      </EmptyState>
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CatalogPage />} />
        <Route path="inzerat/:id" element={<ItemDetailPage />} />
        <Route path="prihlasenie" element={<AuthPage key="login" mode="login" />} />
        <Route path="registracia" element={<AuthPage key="register" mode="register" />} />
        <Route path="pridat" element={<RequireAuth><ItemFormPage key="create" mode="create" /></RequireAuth>} />
        <Route path="upravit/:id" element={<RequireAuth><ItemFormPage key="edit" mode="edit" /></RequireAuth>} />
        <Route path="objednavka/:id" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
        <Route path="objednavky" element={<RequireAuth><OrdersPage /></RequireAuth>} />
        <Route path="moje-inzeraty" element={<RequireAuth><MyItemsPage /></RequireAuth>} />
        <Route path="profil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        {/* Návrat zo Stripe – backend posiela {PUBLIC_API_URL}/api/v1/payments/success|cancel */}
        <Route path="api/v1/payments/success" element={<PaymentResultPage result="success" />} />
        <Route path="api/v1/payments/cancel" element={<PaymentResultPage result="cancel" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
