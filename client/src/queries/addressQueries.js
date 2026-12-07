import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {toast} from "react-hot-toast";
import axios from "../api/axios";

export const ADDRESS_QUERY_KEY = ["address", "detail"];

export const useFetchAddress = () => {
  return useQuery({
    queryKey: ADDRESS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await axios.get("/address");
      return data?.address ?? data ?? null;
    },
  });
};

export const useAddAddress = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (addressData) => {
            const {data} = await axios.post("/address", addressData);
            return data.address;
        },
        onSuccess: (data) => {
            toast.success(data?.message || "Address added successfully");
            queryClient.invalidateQueries({queryKey: ADDRESS_QUERY_KEY});
        },
        onError: (error) => {
            toast.error(
              error?.response?.data?.message ||
                "Couldn't save address. Please try again.",
            );
        }
    })
}

export const useDeleteAddress = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async () => {
            const {data} = await axios.delete("/address");
            return data;
        },
        onSuccess: (data) => {
            toast.success(data?.message || "Address deleted successfully");
            queryClient.invalidateQueries({queryKey: ADDRESS_QUERY_KEY})
        },
        onError: (error) => {
            toast.error(
              error?.response?.data?.message ||
                "Couldn't delete address. Please try again.",
            );
        }   
     })
}