import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import axios from "../api/axios";

export const AUTH_PROFILE_QUERY_KEY = ["auth", "profile"];

export const useAuthProfile = ({ enabled = true } = {}) => {
  return useQuery({
    queryKey: AUTH_PROFILE_QUERY_KEY,
    enabled,
    retry: false,
    queryFn: async () => {
      try {
        const { data } = await axios.get("/auth/profile");
        return data;
      } catch (error) {
        if (error.response?.status === 401) {
          return null;
        }

        throw error;
      }
    },
  });
};

export const useSignup = () => {
  return useMutation({
    mutationFn: async ({ name, email, password, role }) => {
      const { data } = await axios.post("/auth/signup", {
        name,
        email,
        password,
        role,
      });
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Account Created Successfully.");
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "An error occurred");
    },
  });
};

export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, password }) => {
      const { data } = await axios.post("/auth/login", { email, password });
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_PROFILE_QUERY_KEY, data);
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "An error occurred");
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await axios.post("/auth/logout");
      return data;
    },
    onSuccess: () => {
      queryClient.setQueryData(AUTH_PROFILE_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ["wishlist"] });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "An error occurred during logout",
      );
    },
  });
};
