import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import axios from "../api/axios";

export const CART_QUERY_KEY = ["cart"];
export const COUPON_QUERY_KEY = ["coupon", "available"];
export const APPLIED_COUPON_QUERY_KEY = ["coupon", "applied"];

export const useCart = ({ enabled = true } = {}) => {
  return useQuery({
    queryKey: CART_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const { data } = await axios.get("/cart");
      return Array.isArray(data) ? data : [];
    },
  });
};

export const useIsInCart = (productId, { enabled = true } = {}) => {
  const { data: cart = [] } = useCart({ enabled });
  return cart.some((item) => item._id === productId);
};

export const useAddToCart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (product) => {
      const size = product.size || product.sizes?.[0] || "One Size";
      const quantity = product.quantity || 1;
      const { data } = await axios.post("/cart", {
        productId: product._id,
        size,
        quantity,
      });
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Product added to cart");
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "An error occurred");
    },
  });
};

export const useUpdateCartItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ productId, quantity, size }) => {
      if (quantity === 0) {
        const { data } = await axios.delete(`/cart/${productId}`);
        return data;
      }
      const payload = size ? { quantity, size } : { quantity };
      const { data } = await axios.put(`/cart/${productId}`, payload);
      return data;
    },

    onMutate: async ({ productId, quantity, size }) => {
      // 1. Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });

      // 2. Snapshot the previous cart for rollback
      const previousCart = queryClient.getQueryData(CART_QUERY_KEY);

      // 3. Optimistically update the cached cart immediately
      queryClient.setQueryData(CART_QUERY_KEY, (old = []) => {
        if (quantity === 0) {
          return old.filter((item) => item._id !== productId);
        }
        return old.map((item) =>
          item._id === productId
            ? { ...item, quantity, ...(size ? { size } : {}) }
            : item,
        );
      });

      return { previousCart };
    },

    onError: (error, _variables, context) => {
      // Roll back to the snapshot if the API call fails
      if (context?.previousCart) {
        queryClient.setQueryData(CART_QUERY_KEY, context.previousCart);
      }
      toast.error(error?.response?.data?.message || "Failed to update cart");
    },

    onSettled: () => {
      // Sync with server truth after success or error
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

export const useRemoveFromCart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (productId) => {
      const { data } = await axios.delete(`/cart/${productId}`);
      return data;
    },

    onMutate: async (productId) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });
      const previousCart = queryClient.getQueryData(CART_QUERY_KEY);

      queryClient.setQueryData(CART_QUERY_KEY, (old = []) =>
        old.filter((item) => item._id !== productId),
      );

      return { previousCart };
    },

    onError: (error, _productId, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(CART_QUERY_KEY, context.previousCart);
      }
      toast.error(error?.response?.data?.message || "An error occurred");
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

export const useClearCart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await axios.delete("/cart");
      return data;
    },
    onSuccess: () => {
      queryClient.setQueryData(CART_QUERY_KEY, []);
      queryClient.setQueryData(APPLIED_COUPON_QUERY_KEY, null);
      queryClient.invalidateQueries({ queryKey: COUPON_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "An error occurred");
    },
  });
};

export const useCoupon = ({ enabled = true } = {}) => {
  return useQuery({
    queryKey: COUPON_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const { data } = await axios.get("/coupons");
      return data || null;
    },
  });
};

export const useAppliedCoupon = () => {
  return useQuery({
    queryKey: APPLIED_COUPON_QUERY_KEY,
    queryFn: () => null,
    initialData: null,
    staleTime: Infinity,
    gcTime: Infinity,
  });
};

export const useApplyCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (code) => {
      const { data } = await axios.post("/coupons/validate", { code });
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(COUPON_QUERY_KEY, data);
      toast.success("Coupon applied successfully");
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to apply coupon");
    },
  });
};

export const useRemoveCoupon = () => {
  const queryClient = useQueryClient();

  return () => {
    queryClient.setQueryData(APPLIED_COUPON_QUERY_KEY, null);
    toast.success("Coupon removed");
  };
};

export const useCartTotals = ({ enabled = true } = {}) => {
  const { data: cart = [] } = useCart({ enabled });
  const { data: appliedCoupon = null } = useAppliedCoupon();

  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0,
  );

  const discountPercentage = appliedCoupon?.discountPercentage || 0;
  const discountAmount = (subtotal * discountPercentage) / 100;
  const total = Math.max(0, subtotal - discountAmount);
  const isCouponApplied = Boolean(appliedCoupon);

  return {
    subtotal,
    discountAmount,
    total,
    isCouponApplied,
    coupon: appliedCoupon,
  };
};
