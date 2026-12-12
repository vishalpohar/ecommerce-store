import { Tag } from "lucide-react";
import { useEffect, useState } from "react";
import {
  useAppliedCoupon,
  useApplyCoupon,
  useCoupon,
  useRemoveCoupon,
} from "../queries/cartQueries";
import { useAuthProfile } from "../queries/userQueries";

const GiftCouponCard = () => {
  const [userInputCode, setUserInputCode] = useState("");

  const { data: user } = useAuthProfile();
  const { data: availableCoupon = null } = useCoupon({
    enabled: Boolean(user),
  });
  const { data: appliedCoupon = null } = useAppliedCoupon();
  const { mutate: applyCoupon, isPending: isApplying } = useApplyCoupon();
  const removeCoupon = useRemoveCoupon();

  useEffect(() => {
    if (availableCoupon?.code && !appliedCoupon) {
      setUserInputCode((prev) => prev || availableCoupon.code);
    }
  }, [availableCoupon?.code, appliedCoupon]);

  const handleApplyCoupon = () => {
    const code = userInputCode.trim();
    if (!code || isApplying) return;
    applyCoupon(code);
  };

  const handleRemoveCoupon = () => {
    removeCoupon();
    setUserInputCode(availableCoupon?.code || "");
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-5">
      <div className="space-y-3.5">
        {appliedCoupon ? (
          <div className="flex items-center justify-between gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
            <div className="flex items-center gap-2 min-w-0">
              <Tag
                className="w-4 h-4 text-emerald-600 shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-emerald-800 truncate">
                {appliedCoupon.code} — {appliedCoupon.discountPercentage}% off
              </span>
            </div>
            <button
              type="button"
              onClick={handleRemoveCoupon}
              className="text-xs font-semibold text-red-600 hover:text-red-700 shrink-0">
              Remove
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Coupon code"
              className="flex-1 min-w-0 px-3.5 py-2 text-sm text-gray-800 bg-gray-50/70 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition"
              placeholder="Enter coupon code"
              value={userInputCode}
              onChange={(e) => setUserInputCode(e.target.value.toUpperCase())}
              disabled={isApplying}
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={!userInputCode.trim() || isApplying}
              className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-blue-600 text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0">
              {isApplying ? "Applying..." : "Apply"}
            </button>
          </div>
        )}

        {availableCoupon && !appliedCoupon && (
          <div className="p-3 bg-blue-50 border border-blue-200/80 rounded-xl">
            <p className="text-xs sm:text-sm text-blue-800">
              Available coupon: <strong>{availableCoupon.code}</strong> (
              {availableCoupon.discountPercentage}% off)
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GiftCouponCard;
