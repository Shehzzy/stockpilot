import { Routes, Route } from 'react-router-dom';
import { LayoutDashboard, ScanBarcode, Receipt, Package, Truck, History, BarChart3, Users as UsersIcon, UserRound } from 'lucide-react';
import DashboardLayout from './components/layout/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';
import Logo from './components/Logo';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import Account from './pages/Account';
import Dashboard from './pages/Dashboard';
import Pos from './pages/Pos';
import Sales from './pages/Sales';
import SaleInvoice from './pages/SaleInvoice';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Suppliers from './pages/Suppliers';
import Movements from './pages/Movements';
import Reports from './pages/admin/Reports';
import Users from './pages/admin/Users';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pos', label: 'Point of sale', icon: ScanBarcode },
  { to: '/sales', label: 'Sales', icon: Receipt },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/movements', label: 'Stock ledger', icon: History },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['admin'] },
  { to: '/users', label: 'Team', icon: UsersIcon, roles: ['admin'] },
  { to: '/account', label: 'My account', icon: UserRound },
];

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route element={<ProtectedRoute><DashboardLayout nav={nav} brand={<Logo light />} /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="pos" element={<Pos />} />
          <Route path="sales" element={<Sales />} />
          <Route path="sales/:id" element={<SaleInvoice />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductDetail />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="movements" element={<Movements />} />
          <Route path="reports" element={<ProtectedRoute roles={['admin']}><Reports /></ProtectedRoute>} />
          <Route path="users" element={<ProtectedRoute roles={['admin']}><Users /></ProtectedRoute>} />
          <Route path="account" element={<Account />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
