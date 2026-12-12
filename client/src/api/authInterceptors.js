import axios from "../api/axios";
import { AUTH_PROFILE_QUERY_KEY } from "../queries/userQueries";

const SKIP_REFRESH_ENDPOINTS = [
  "/auth/login",
  "/auth/signup",
  "/auth/logout",
  "/auth/refresh-token",
];

let refreshPromise = null;

export const refreshAuthToken = async (queryClient) => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post("/auth/refresh-token")
      .then(({ data }) => data)
      .catch((error) => {
        queryClient.setQueryData(AUTH_PROFILE_QUERY_KEY, null);
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

export const setupAuthInterceptors = (api, queryClient) => {
  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;

      if (!originalRequest) {
        return Promise.reject(error);
      }

      const status = error.response?.status;
      const shouldSkipRefresh = SKIP_REFRESH_ENDPOINTS.some((endpoint) =>
        originalRequest.url?.includes(endpoint),
      );

      if (status !== 401 || originalRequest._retry || shouldSkipRefresh) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        await refreshAuthToken(queryClient);

        return api(originalRequest);
      } catch (refreshError) {
        queryClient.setQueryData(AUTH_PROFILE_QUERY_KEY, null);
        return Promise.reject(refreshError);
      }
    },
  );
};
