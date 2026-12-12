import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import axios from "../api/axios";

export const WISHLIST_QUERY_KEY = ["wishlist", "products"];

export const useGetWishlist = ({ enabled = true } = {}) => {
  return useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const { data } = await axios.get("/wishlist");
      return data;
    },
  });
};

export const useAddToWishlist = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (product) => {
      const { data } = await axios.post(`/wishlist/add/${product._id}`);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Added to wishlist");
      queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Couldn't add product.");
    },
  });
};

export const useRemoveFromWishlist = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (productId) => {
      const { data } = await axios.delete(`/wishlist/${productId}`);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Removed from wishlist");
      queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "Couldn't remove from wishlist",
      );
    },
  });
};

export const useIsInWishlist = (productId, { enabled = true } = {}) => {
  const { data: wishlist = [] } = useGetWishlist({
    enabled: enabled && Boolean(productId),
  });
  
  if (!enabled || !productId) return false;
  return wishlist.some((item) => item._id === productId);
};
