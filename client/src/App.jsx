import { Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { Toaster } from "react-hot-toast";

import { useAuthProfile } from "./queries/userQueries";

import AuthLayout from "./layouts/AuthLayout";
import PublicLayout from "./layouts/PublicLayout";
import ProtectedRoute from "./routes/ProtectedRoute";

import { ThreeDotsLoader } from "./components/LoadingSpinner";
import ScrollToTop from "./components/ScrollToTop";

import "./index.css";
import { useCart } from "./queries/cartQueries";

import HomePage from "./pages/HomePage";

const SignUpPage = lazy(() => import("./pages/SignUpPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const CategoryPage = lazy(() => import("./pages/category/CategoryPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const CartPage = lazy(() => import("./pages/cart/CartPage"));
const SearchPage = lazy(() => import("./pages/search/SearchPage"));
const WishlistPage = lazy(() => import("./pages/wishlist/WishlistPage"));
const OrdersPage = lazy(() => import("./pages/orders/OrdersPage"));
const ProductDetailsPage = lazy(() => import("./pages/ProductDetailsPage"));
const PurchaseSuccessPage = lazy(() => import("./pages/PurchaseSuccessPage"));
const PurchaseCancelPage = lazy(() => import("./pages/PurchaseCancelPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

const PageLoader = () => (
  <div className="flex justify-center items-center">
    <ThreeDotsLoader height="90" />
  </div>
);

function App() {
  const { data: user, isPending: checkingAuth } = useAuthProfile();

  useCart({ enabled: Boolean(user) });

  return (
    <>
      <ScrollToTop />
      <Routes>
        {/*------ AUTH ROUTES ------*/}
        <Route element={<AuthLayout />}>
          <Route
            path="/signup"
            element={
              <Suspense fallback={<PageLoader />}>
                {!user ? <SignUpPage /> : <Navigate to="/" replace />}
              </Suspense>
            }
          />
          <Route
            path="/login"
            element={
              <Suspense fallback={<PageLoader />}>
                {!user ? <LoginPage /> : <Navigate to="/" replace />}
              </Suspense>
            }
          />
          <Route
            path="/not-found"
            element={
              <Suspense fallback={<PageLoader />}>
                <NotFoundPage />
              </Suspense>
            }
          />
        </Route>

        <Route element={<PublicLayout />}>
          <Route
            path="/"
            element={ <HomePage /> }
          />
          <Route
            path="/category/:category"
            element={
              <Suspense fallback={<PageLoader />}>
                <CategoryPage />
              </Suspense>
            }
          />
          <Route
            path="/search"
            element={
              <Suspense fallback={<PageLoader />}>
                <SearchPage />
              </Suspense>
            }
          />
          <Route
            path="/product-details/:id"
            element={
              <Suspense fallback={<PageLoader />}>
                <ProductDetailsPage />
              </Suspense>
            }
          />

          {/* PROTECTED */}
          <Route
            path="/cart"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <CartPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/wishlist"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <WishlistPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <CheckoutPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <OrdersPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/purchase-success"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <PurchaseSuccessPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/purchase-cancel"
            element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <PurchaseCancelPage />
                </Suspense>
              </ProtectedRoute>
            }
          />

          {/* ADMIN */}
          <Route
            path="/seller"
            element={
              <ProtectedRoute sellerOnly>
                <Suspense fallback={<PageLoader />}>
                  <DashboardPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/not-found" replace />} />
      </Routes>

      <Toaster />
    </>
  );
}

export default App;
