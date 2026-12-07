import { useQueryClient } from "@tanstack/react-query";
import { Tag } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  COUPON_QUERY_KEY,
  useApplyCoupon,
  useCoupon,
} from "../queries/cartQueries";
import { useAuthProfile } from "../queries/userQueries";

const GiftCouponCard = () => {
  const [userInputCode, setUserInputCode] = useState("");
  const [isCouponApplied, setIsCouponApplied] = useState(false);

  const queryClient = useQueryClient();
  const { data: user } = useAuthProfile();
  const { data: coupon = null } = useCoupon({ enabled: Boolean(user) });
  const { mutate: applyCoupon, isPending: isApplying } = useApplyCoupon();

  useEffect(() => {
    if (coupon?.code && !userInputCode) {
      setUserInputCode(coupon.code);
    }
  }, [coupon, userInputCode]);

  const handleApplyCoupon = () => {
    const code = userInputCode.trim();
    if (!code || isApplying) return;

    applyCoupon(code, {
      onSuccess: () => {
        setIsCouponApplied(true);
      },
    });
  };

  const handleRemoveCoupon = () => {
    queryClient.setQueryData(COUPON_QUERY_KEY, null);
    setIsCouponApplied(false);
    setUserInputCode("");
    toast.success("Coupon removed");
  };

  const activeCoupon = isCouponApplied ? coupon : null;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 transform transition-all duration-500 hover:shadow-lg">
      <div className="space-y-4">
        {/* Input Field */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            {!activeCoupon && (
              <input
                type="text"
                className="w-full px-4 py-2 text-gray-700 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all duration-200"
                placeholder="e.g. SUMMER25"
                value={userInputCode}
                onChange={(e) => setUserInputCode(e.target.value.toUpperCase())}
                disabled={isApplying}
              />
            )}
          </div>

          {/* Action Buttons */}
          {activeCoupon ? (
            <div className="w-full flex justify-center items-center gap-3">
              <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-green-600" />
                  <span className="text-sm font-medium text-green-800">
                    {activeCoupon.code} - {activeCoupon.discountPercentage}% off
                    applied
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="flex items-center justify-center text-md py-1 px-2 text-red-600 font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Remove"
                onClick={handleRemoveCoupon}
                disabled={isApplying}>
                Remove
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-sm font-semibold rounded-md py-2 px-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Apply Coupon"
              onClick={handleApplyCoupon}
              disabled={!userInputCode.trim() || isApplying}>
              {isApplying ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Applying...
                </div>
              ) : (
                "Apply Coupon"
              )}
            </button>
          )}
        </div>

        {/* Available Coupon Info */}
        {coupon && !activeCoupon && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              You have a coupon available: <strong>{coupon.code}</strong> -{" "}
              {coupon.discountPercentage}% off
            </p>
          </div>
        )}
      </div>

      {/* Help Text */}
      <p className="text-xs text-gray-500 mt-4 text-center">
        Enter your coupon code above to apply discount to your order
      </p>
    </div>
  );
};

export default GiftCouponCard;
