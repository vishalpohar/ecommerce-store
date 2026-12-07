import { useMutation } from "@tanstack/react-query";
import {toast} from "react-hot-toast";
import axios from "../api/axios";

export const useNewDescription = () => {
    return useMutation({
        mutationFn: async (productName) => {
            const { data } = await axios.post("/ai/generate-description", {
              productName,
            });
            return data.description;
        },
        onError: (error) => {
            toast.error(error?.response?.data?.error || "Couldn't generate description.")
        }
    })
}