import { TrendingUp } from "lucide-react";
import { useAuthProfile } from "../queries/userQueries";
import { useCart } from "../queries/cartQueries";
import { useProductRecommendations } from "../queries/productQueries";
import ProductCard from "./ProductCard";
import SkeletonLoader from "./SkeletonLoader";

const PeopleAlsoBought = () => {
  const { data: user } = useAuthProfile();
  const { data: cart = [] } = useCart({ enabled: Boolean(user) });

  const {
    data: recommendedProducts = [],
    isLoading: isFetchingRecommendations,
    isError,
  } = useProductRecommendations();

  if (!isFetchingRecommendations && recommendedProducts.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="recommendations-heading">
      {/* Header */}
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">
          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
          Recommended for You
        </span>
        <h2
          id="recommendations-heading"
          className="text-2xl md:text-3xl font-serif font-bold text-gray-900 mt-1 tracking-tight">
          Frequently Bought Together
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Pieces customers often pair with items in their bag.
        </p>
      </div>

      {/* Horizontal Snap Rail on Mobile / Clean Grid on Desktop */}
      <div className="flex lg:grid lg:grid-cols-4 gap-3 sm:gap-5 overflow-x-auto lg:overflow-visible pb-2 snap-x snap-mandatory">
        {isFetchingRecommendations ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="w-[200px] sm:w-[240px] lg:w-auto shrink-0 snap-start">
              <SkeletonLoader />
            </div>
          ))
        ) : isError ? (
          <p className="text-center text-sm text-red-600 py-10">
            Unable to load recommendations right now. Please try again.
          </p>
        ) : (
          recommendedProducts.map((product) => {
            const inCart = cart.some((item) => item._id === product._id);

            return (
              <div
                key={product._id}
                className="w-[200px] sm:w-[240px] lg:w-auto shrink-0 snap-start">
                <ProductCard product={product} inCart={inCart} />
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};

export default PeopleAlsoBought;
