import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import axios from "../api/axios";

export const useSellerProducts = (page = 1, limit = 10) => {
  return useQuery({
    queryKey: ["products", "seller", { page, limit }],
    queryFn: async () => {
      const { data } = await axios.get(
        `/products/seller?page=${page}&limit=${limit}`,
      );
      return data;
    },
    placeholderData: (previousData) => previousData,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (productData) => {
      const { data } = await axios.post("/products", productData);
      return data;
    },
    onSuccess: () => {
      toast.success("Product published successfully");
      queryClient.invalidateQueries({ queryKey: ["products", "seller"] });
      queryClient.invalidateQueries({ queryKey: ["products", "featured"] });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || "Failed to create product");
    },
  });
};

export const useProductById = (productId) => {
  return useQuery({
    queryKey: ["products", "detail", productId],
    enabled: Boolean(productId),
    queryFn: async () => {
      const { data } = await axios.get(`/products/product/${productId}`);
      return data.product;
    },
  });
};

export const useInfiniteCategoryProducts = (category, sortBy = "newest", limit = 10) => {
  return useInfiniteQuery({
    queryKey: ["products", "category", "infinite", { category, sortBy, limit }],
    enabled: Boolean(category),
    initialPageParam: 1,
    queryFn: async ({pageParam = 1}) => {
      const { data } = await axios.get(
        `/products/category?category=${category}&sort=${sortBy}&page=${pageParam}&limit=${limit}`,
      );
      return data;
    },
    getNextPageParam: (lastPage) => {
        const currentPage = lastPage?.currentPage ?? lastPage?.page ?? 1;
        const totalPages = lastPage?.totalPages ?? 1;
        return currentPage < totalPages ? currentPage + 1 : undefined
    }
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({productId, productData}) => {
      const { data } = await axios.patch(`/products/${productId}`, productData);
      return data;
    },
    onSuccess: (_data, {productId}) => {
      toast.success("Product data updated successfully");
      queryClient.invalidateQueries({ queryKey: ["products", "seller"] });
      queryClient.invalidateQueries({ queryKey: ["products", "featured"] });
      queryClient.invalidateQueries({ queryKey: ["products", "category"] });
      queryClient.invalidateQueries({ queryKey: ["products", "search"] });
      queryClient.invalidateQueries({
        queryKey: ["products", "detail", productId],
      });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || "Failed to update product");
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (productId) => {
      const { data } = await axios.delete(`/products/${productId}`);
      return data;
    },
    onSuccess: (_data, {productId}) => {
      toast.success("Product deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["products", "seller"] });
      queryClient.invalidateQueries({ queryKey: ["products", "featured"] });
      queryClient.invalidateQueries({ queryKey: ["products", "category"] });
      queryClient.invalidateQueries({ queryKey: ["products", "search"] });
      queryClient.removeQueries({
        queryKey: ["products", "detail", productId],
      });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || "Failed to delete product");
    },
  });
};

export const useFeaturedProducts = () => {
  return useQuery({
    queryKey: ["products", "featured"],
    queryFn: async () => {
      const { data } = await axios.get("/products/featured");
      return Array.isArray(data) ? data : (data.products ?? []);
    },
  });
};

export const useToggleFeatured = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (productId) => {
      const { data } = await axios.patch(`/products/${productId}/featured`);
      return data;
    },
    onSuccess: () => {
      toast.success("Featured status updated");
      queryClient.invalidateQueries({ queryKey: ["products", "featured"] });
      queryClient.invalidateQueries({ queryKey: ["products", "seller"] });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || "Failed to update product");
    },
  });
};

export const useInfiniteSearchProduct = (
  query,
  sortBy = "newest",
  limit = 10,
) => {
  return useInfiniteQuery({
    queryKey: ["products", "search", "infinite", { query, sortBy, limit }],
    enabled: Boolean(query?.trim()),
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const { data } = await axios.get(
        `/products/search?query=${encodeURIComponent(query)}&sort=${sortBy}&page=${pageParam}&limit=${limit}`,
      );
      return data;
    },
    getNextPageParam: (lastPage, allPages) => {
      const totalPages = lastPage?.totalPages ?? 1;
      const nextPage = allPages.length + 1;
      return nextPage <= totalPages ? nextPage : undefined;
    },
  });
};

export const useMyOrders = (page = 1, limit = 5) => {
  return useQuery({
    queryKey: ["products", "orders", { page, limit }],
    queryFn: async () => {
      const { data } = await axios.get(
        `/products/orders?page=${page}&limit=${limit}`,
      );
      return data;
    },
    placeholderData: (previousData) => previousData,
  });
};

export const useProductRecommendations = () => {
  return useQuery({
    queryKey: ["products", "recommendations"],
    queryFn: async () => {
      const { data } = await axios.get("/products/recommendations");
      return data;
    },
  });
};

// export const useSellerProductsInfinite = (limit = 10) => {
//   return useInfiniteQuery({
//     queryKey: ["products", "seller", "infinite", { limit }],
//     initialPageParam: 1,
//     queryFn: async ({ pageParam }) => {
//       const { data } = await axios.get(
//         `/products/seller?page=${pageParam}&limit=${limit}`,
//       );
//       return data; // Expected: { products: [...], page, totalPages }
//     },
//     getNextPageParam: (lastPage) => {
//       const currentPage = lastPage?.page ?? 1;
//       const totalPages = lastPage?.totalPages ?? 1;
//       return currentPage < totalPages ? currentPage + 1 : undefined;
//     },
//   });
// };