import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import ProductCard from "../../components/ProductCard";
import SkeletonLoader from "../../components/SkeletonLoader";
import EmptySearchPage from "./EmptySearchPage";
import { ThreeDotsLoader } from "../../components/LoadingSpinner";
import SortDropdown from "../../components/ui/SortDropdown";
import { useInfiniteSearchProduct } from "../../queries/productQueries";
import { useCart } from "../../queries/cartQueries";
import { useMemo } from "react";
import { useAuthProfile } from "../../queries/userQueries";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
];

const SearchPage = () => {
  const { search } = useLocation();
  const query = new URLSearchParams(search).get("query");

  const [sortBy, setSortBy] = useState("newest");

  const { data: user } = useAuthProfile();
  const { data: cart = [] } = useCart({ enabled: Boolean(user) });

  const {
    data,
    isLoading: isSearching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteSearchProduct(query, sortBy, 10);

  const loadMoreRef = useRef(null);

  const searchedProducts = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap(
      (pageData) =>
        pageData?.searchResult ??
        pageData?.searchResults ??
        pageData?.products ??
        [],
    );
  }, [data]);

  const cartProductIds = useMemo(
    () => new Set(cart.map((item) => item._id)),
    [cart],
  );

  const isInitialLoading = isSearching && searchedProducts.length === 0;

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      {
        rootMargin: "100px", // preload before reaching bottom
      },
    );

    observer.observe(loadMoreRef.current);

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, query, sortBy]);

  return (
    <div className="py-4">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4">
          {/* Controls */}
          {searchedProducts.length > 0 && (
            <div className="flex flex-row justify-between items-center gap-1">
              <p className="text-gray-700 text-sm md:text-xl font-semibold font-serif">
                Search Results
              </p>
              <SortDropdown
                options={SORT_OPTIONS}
                value={sortBy}
                onChange={setSortBy}
              />
            </div>
          )}
        </div>

        {/* Results */}
        {isInitialLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonLoader key={i} />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 mb-4">
              {searchedProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  inCart={cartProductIds.has(product._id)}
                />
              ))}
            </div>

            {/* 👇 Infinite scroll trigger */}
            <div ref={loadMoreRef} className="h-10" />

            {isFetchingNextPage && <ThreeDotsLoader height="10" color="#4b5563" />}
          </>
        )}

        {!isSearching && searchedProducts.length === 0 && (
          <EmptySearchPage query={query} />
        )}
      </div>
    </div>
  );
};

export default SearchPage;
