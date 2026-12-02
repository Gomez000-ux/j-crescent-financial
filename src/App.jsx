
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import FinancialCalendar from "./pages/FinancialCalendar";
import Transactions from "./pages/Transactions";
import Reports from "./pages/Reports";
import Branches from "./pages/Branches";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* PUBLIC ROUTE */}
        <Route path="/login" element={<Login />} />

        {/* PROTECTED ROUTES */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>

            <Route path="/" element={<Dashboard />} />

            <Route
              path="/calendar"
              element={<FinancialCalendar />}
            />

            <Route
              path="/transactions"
              element={<Transactions />}
            />

            <Route
              path="/reports"
              element={<Reports />}
            />

            <Route
              path="/branches"
              element={<Branches />}
            />

          </Route>
        </Route>

        {/* UNKNOWN ROUTES */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
