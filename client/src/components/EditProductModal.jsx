import { useEffect, useState } from "react";
import { ChevronDown, X, ImagePlus, Trash2, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useUpdateProduct } from "../queries/productQueries";
import {
  SIZE_OPTIONS_BY_CATEGORY,
  getSizeOptionsForCategory,
} from "../utils/sizeOptions";

const CATEGORIES = Object.keys(SIZE_OPTIONS_BY_CATEGORY);

const EditProductModal = ({ product, onClose }) => {
  const {mutateAsync: updateProduct, isPending: isUpdatingProduct} = useUpdateProduct();

  const initialCategory = (product.category || "").toLowerCase();
  const initialSizes =
    Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes
      : getSizeOptionsForCategory(initialCategory);

  const [formData, setFormData] = useState({
    name: product.name || "",
    description: product.description || "",
    price: product.price ?? "",
    category: initialCategory,
    sizes: initialSizes
  });

  const [image, setImage] = useState(undefined);
  const [preview, setPreview] = useState(product.image || "");
  const [removeImage, setRemoveImage] = useState(false);

  const availableSizes = formData.category
    ? getSizeOptionsForCategory(formData.category)
    : ["One Size"];

  const isOneSizeOnly =
    availableSizes.length === 1 && availableSizes[0] === "One Size";

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape" && !isUpdatingProduct) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, isUpdatingProduct]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "category") {
      setFormData((prev) => ({
        ...prev,
        category: value,
        sizes: getSizeOptionsForCategory(value),
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const toggleSize = (size) => {
    setFormData((prev) => {
      const exists = prev.sizes.includes(size);
      return {
        ...prev,
        sizes: exists
          ? prev.sizes.filter((s) => s !== size)
          : [...prev.sizes, size],
      };
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image file");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size should be less than 5MB");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImage(reader.result);
      setPreview(reader.result);
      setRemoveImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImage(undefined);
    setPreview("");
    setRemoveImage(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.sizes.length === 0) {
      toast.error("Please select at least one available size");
      return;
    }

    const payload = {
      name: formData.name,
      description: formData.description,
      category: formData.category,
      price: Number(formData.price),
      sizes: formData.sizes,
    };

    if (image !== undefined) {
      payload.image = image;
    } else if (removeImage) {
      payload.image = null;
    }

    try {
      const updatedProduct = await updateProduct({
        productId: product._id,
        productData: payload,
      });

      if (updatedProduct) {
        onClose();
      }
    } catch (error) {
      console.error("Failed to update product:", error);
    }
  };

  const categoryOptions =
    formData.category && !CATEGORIES.includes(formData.category)
      ? [formData.category, ...CATEGORIES]
      : CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isUpdatingProduct) {
          onClose();
        }
      }}>
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl animate-fadeSlideRight">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Edit Product
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Update your product information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isUpdatingProduct}
            aria-label="Close edit product modal"
            className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50">
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Product Name */}
          <div>
            <label
              htmlFor="edit-name"
              className="mb-2 block text-sm font-medium text-gray-700">
              Product Name
            </label>

            <input
              id="edit-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="edit-description"
              className="mb-2 block text-sm font-medium text-gray-700">
              Description
            </label>

            <textarea
              id="edit-description"
              name="description"
              rows={4}
              value={formData.description}
              onChange={handleChange}
              required
              className="w-full resize-y rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Price and Category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-price"
                className="mb-2 block text-sm font-medium text-gray-700">
                Price (₹)
              </label>

              <input
                id="edit-price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={formData.price}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="edit-category"
                className="mb-2 block text-sm font-medium text-gray-700">
                Category
              </label>

              <div className="relative">
                <select
                  id="edit-category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  required
                  className="w-full appearance-none rounded-lg border border-gray-300 bg-white px-4 py-3 pr-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 cursor-pointer">
                  <option value="">Select a category</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* Available Sizes */}
          {formData.category && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="block text-sm font-medium text-gray-700">
                  Available Sizes
                </span>
                {!isOneSizeOnly && (
                  <span className="text-xs text-gray-500">
                    {formData.sizes.length} selected
                  </span>
                )}
              </div>

              {isOneSizeOnly ? (
                <span className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                  One Size
                </span>
              ) : (
                <div
                  role="group"
                  aria-label="Edit available sizes"
                  className="flex flex-wrap gap-2">
                  {availableSizes.map((size) => {
                    const isSelected = formData.sizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => toggleSize(size)}
                        aria-pressed={isSelected}
                        className={`min-w-12 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all duration-150 ${
                          isSelected
                            ? "bg-gray-900 text-white border-gray-900 shadow-2xs"
                            : "bg-gray-50/70 text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-white"
                        }`}>
                        {size}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Product Image */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Product Image
            </label>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {preview ? (
                <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-xl border border-gray-200">
                  <img
                    src={preview}
                    alt="Product preview"
                    className="h-full w-full object-cover"
                  />

                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    aria-label="Remove product image"
                    className="absolute right-2 top-2 rounded-full bg-red-500 p-1.5 text-white shadow hover:bg-red-600">
                    <Trash2 size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50">
                  <ImagePlus className="text-gray-400" size={32} />
                </div>
              )}

              <div className="flex-1">
                <label
                  htmlFor="edit-image"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
                  <ImagePlus size={17} />
                  Choose Image
                </label>

                <input
                  id="edit-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />

                <p className="mt-2 text-xs text-gray-500">
                  PNG, JPG, WebP up to 5MB.
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isUpdatingProduct}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50">
              Cancel
            </button>

            <button
              type="submit"
              disabled={isUpdatingProduct || formData.sizes.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {isUpdatingProduct ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProductModal;
