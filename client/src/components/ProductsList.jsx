import {
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Package,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  useSellerProducts,
  useToggleFeatured,
  useDeleteProduct,
} from "../queries/productQueries";
import { formatPriceInRupees } from "../utils/formatCurrency";
import EditProductModal from "./EditProductModal";
import { ThreeDotsLoader } from "./LoadingSpinner";

const getOptimizedThumb = (url) => {
  if (!url || !url.includes("/upload/")) return url;
  return url.replace("/upload/", "/upload/f_auto,q_auto,w_120,c_limit/");
};

const ProductsList = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const {
    data: sellerData,
    isLoading,
    isFetching,
    isError,
  } = useSellerProducts(page, limit);

  const { mutate: toggleFeatured, isPending: isTogglingFeatured } =
    useToggleFeatured();
  const { mutate: deleteProduct, isPending: isDeletingProduct } =
    useDeleteProduct();

  const products = Array.isArray(sellerData)
    ? sellerData
    : (sellerData?.products ?? []);
  const totalPages = Math.max(1, sellerData?.totalPages ?? 1);
  const totalProducts = sellerData?.totalProducts ?? products.length;

  // Reset to page 1 whenever page size changes
  const handleLimitChange = (nextLimit) => {
    setLimit(nextLimit);
    setPage(1);
  };

  // Clamp page if totalPages shrinks after deletions or filter changes
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const hasProducts = products.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/70 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Showing{" "}
            <span className="font-medium text-gray-700">{products.length}</span>{" "}
            {totalProducts > products.length ? `of ${totalProducts} ` : ""}
            {products.length === 1 ? "product" : "products"} (Page {page} of{" "}
            {totalPages})
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
          <span>Per page:</span>
          <select
            value={limit}
            onChange={(e) => handleLimitChange(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-gray-900">
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </label>
      </div>

      {/* Error State */}
      {isError && (
        <div className="py-12 px-4 text-center text-sm text-red-600">
          Failed to load seller products. Please try again.
        </div>
      )}

      {/* Initial Loader */}
      {isLoading && !hasProducts && (
        <div className="flex justify-center py-12">
          <ThreeDotsLoader height="10" color="#4b5563" />
        </div>
      )}

      {/* Table */}
      {!isLoading && hasProducts && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50/60 border-b border-gray-100">
              <tr>
                <th
                  scope="col"
                  className="px-5 sm:px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Product
                </th>
                <th
                  scope="col"
                  className="px-5 sm:px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Price
                </th>
                <th
                  scope="col"
                  className="px-5 sm:px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Category
                </th>
                <th
                  scope="col"
                  className="px-5 sm:px-6 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Featured
                </th>
                <th
                  scope="col"
                  className="px-5 sm:px-6 py-3.5 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {products.map((product) => (
                <tr
                  key={product._id}
                  className="hover:bg-gray-50/70 transition-colors duration-150">
                  <td className="px-5 sm:px-6 py-4">
                    <div className="flex items-center gap-3.5 max-w-xs sm:max-w-sm">
                      <div className="shrink-0 h-12 w-12 bg-gray-100 rounded-xl overflow-hidden border border-gray-200/80">
                        <img
                          className="h-12 w-12 object-cover"
                          src={getOptimizedThumb(product.image)}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          width={48}
                          height={48}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate mt-0.5">
                          {product.description}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 sm:px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-semibold text-gray-900 tabular-nums">
                      {formatPriceInRupees(product.price)}
                    </span>
                  </td>

                  <td className="px-5 sm:px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 capitalize">
                      {product.category}
                    </span>
                  </td>

                  <td className="px-5 sm:px-6 py-4 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={isTogglingFeatured}
                      onClick={() => toggleFeatured(product._id)}
                      aria-label={
                        product.isFeatured
                          ? `Remove ${product.name} from featured`
                          : `Mark ${product.name} as featured`
                      }
                      aria-pressed={product.isFeatured}
                      className={`p-2 rounded-xl transition-colors duration-200 disabled:opacity-50 ${
                        product.isFeatured
                          ? "bg-amber-50 text-amber-500 hover:bg-amber-100"
                          : "bg-gray-100 text-gray-400 hover:bg-gray-200 hover:text-gray-600"
                      }`}>
                      <Star
                        aria-hidden="true"
                        className={`h-4 w-4 ${
                          product.isFeatured ? "fill-current" : ""
                        }`}
                      />
                    </button>
                  </td>

                  <td className="px-5 sm:px-6 py-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        to={`/product-details/${product._id}`}
                        aria-label={`View ${product.name}`}
                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors duration-200">
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        aria-label={`Edit ${product.name}`}
                        className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors duration-200">
                        <Edit className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingProduct}
                        onClick={() => deleteProduct(product._id)}
                        aria-label={`Delete ${product.name}`}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors duration-200">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Standard Pagination Controls */}
      {totalPages > 1 && (
        <div className="px-5 sm:px-6 py-4 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
              (pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  disabled={isFetching}
                  onClick={() => setPage(pageNumber)}
                  aria-current={pageNumber === page ? "page" : undefined}
                  className={`min-w-8 h-8 px-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                    pageNumber === page
                      ? "bg-gray-900 text-white"
                      : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-100"
                  }`}>
                  {pageNumber}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            disabled={page >= totalPages || isFetching}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !hasProducts && !isError && (
        <div className="min-h-[36vh] flex flex-col justify-center items-center text-center py-12 px-4">
          <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
            <Package className="h-7 w-7 text-gray-400" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-gray-900 mb-1">
            No products in inventory
          </h3>
          <p className="text-sm text-gray-500 max-w-sm">
            Get started by adding your first product from the Add Product tab.
          </p>
        </div>
      )}

      {selectedProduct && (
        <EditProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
};

export default ProductsList;
