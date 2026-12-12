import mongoose from "mongoose";
import cloudinary from "../lib/cloudinary.js";
import { redis } from "../lib/redis.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import logger from "../utils/logger.js";
import ApiError from "../utils/ApiError.js";

const FEATURED_PROJECTION = {
  _id: 1,
  name: 1,
  image: 1,
  price: 1,
  isFeatured: 1,
  category: 1,
  sizes: 1,
};

const normalizeSizes = (sizes) => {
  if (!Array.isArray(sizes)) return ["One Size"];
  const cleaned = [
    ...new Set(sizes.map((s) => String(s).trim()).filter(Boolean)),
  ];
  return cleaned.length > 0 ? cleaned : ["One Size"];
};

const escapeRegex = (str = "") =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (
  queryPage,
  queryLimit,
  defaultLimit = 10,
  maxLimit = 50,
) => {
  const page = Math.max(1, parseInt(queryPage, 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, parseInt(queryLimit, 10) || defaultLimit),
  );
  return { page, limit, skip: (page - 1) * limit };
};

async function updateFeaturedProductsCache() {
  try {
    const featuredProducts = await Product.find(
      { isFeatured: true },
      FEATURED_PROJECTION,
    ).lean();
    await redis.set("featured_products", JSON.stringify(featuredProducts));
  } catch (error) {
    logger.error(`Failed to update featured products cache: ${error.message}`);
  }
}

export const getSellerProducts = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(
      req.query.page,
      req.query.limit,
      10,
    );

    const [products, total] = await Promise.all([
      Product.find({ seller: req.user._id })
        .sort({
          createdAt: -1,
        })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments({ seller: req.user._id }),
    ]);

    res.json({
      products,
      page,
      totalProducts: total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, "Invalid product ID"));
    }

    const product = await Product.findById(id).lean();

    if (!product) {
      return next(new ApiError(404, "Product not found"));
    }

    res.json({ product });
  } catch (error) {
    return next(error);
  }
};

export const createProduct = async (req, res, next) => {
  let cloudinaryResponse = null;
  try {
    const { name, description, price, image, category, sizes } = req.body;

    if (image) {
      cloudinaryResponse = await cloudinary.uploader.upload(image, {
        folder: "ecommerce/product_images",
        quality: "auto",
        fetch_format: "auto",
      });
    }

    const product = await Product.create({
      name,
      description,
      price,
      image: cloudinaryResponse?.secure_url ?? "",
      imagePublicId: cloudinaryResponse?.public_id ?? null,
      category,
      sizes: normalizeSizes(sizes),
      seller: req.user._id,
    });

    res.status(201).json({ product });
  } catch (error) {
    // Clean up the uploaded image if saving the product fails.
    if (cloudinaryResponse?.public_id) {
      try {
        await cloudinary.uploader.destroy(cloudinaryResponse.public_id);
      } catch (cleanupError) {
        logger.error(`Cloudinary cleanup failed: ${cleanupError.message}`);
      }
    }

    return next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  let uploadedImage = null;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, "Invalid product ID"));
    }

    const { name, description, price, category, image, sizes } = req.body;

    const product = await Product.findOne({
      _id: id,
      seller: req.user._id,
    });

    if (!product) {
      return next(new ApiError(404, "Product not found"));
    }

    const hasChanges = [
      "name",
      "description",
      "price",
      "category",
      "image",
      "sizes",
    ].some((field) => Object.prototype.hasOwnProperty.call(req.body, field));

    if (!hasChanges) {
      return next(new ApiError(400, "No product details provided"));
    }

    if (sizes !== undefined) {
      if (!Array.isArray(sizes) || sizes.length === 0) {
        return next(new ApiError(400, "At least one size must be selected"));
      }
      product.sizes = normalizeSizes(sizes);
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (category !== undefined) product.category = category;

    if (price !== undefined) {
      const parsedPrice = Number(price);

      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return next(new ApiError(400, "Invalid product price"));
      }

      product.price = parsedPrice;
    }

    const oldImagePublicId = product.imagePublicId;

    // Upload replacement image if provided.
    if (image !== undefined && image !== null && image !== "") {
      uploadedImage = await cloudinary.uploader.upload(image, {
        folder: "ecommerce/product_images",
        quality: "auto",
        fetch_format: "auto",
      });

      product.image = uploadedImage.secure_url;
      product.imagePublicId = uploadedImage.public_id;
    }

    // Explicitly passing null removes the existing image.
    if (image === null) {
      product.image = "";
      product.imagePublicId = null;
    }

    await product.save();

    // Delete old image only after successfully saving the update.
    const imageWasReplaced = uploadedImage || image === null;

    if (imageWasReplaced && oldImagePublicId) {
      try {
        await cloudinary.uploader.destroy(oldImagePublicId);
      } catch (error) {
        logger.error(`Failed to delete old product image: ${error.message}`);
      }
    }

    await updateFeaturedProductsCache();

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    // Remove newly uploaded image if the database update fails.
    if (uploadedImage?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        logger.error(`Cloudinary cleanup failed: ${cleanupError.message}`);
      }
    }

    return next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, "Invalid product ID"));
    }

    const product = await Product.findOne({
      _id: id,
      seller: req.user._id,
    });

    if (!product) {
      return next(new ApiError(404, "Prouct not found"));
    }

    await Product.findByIdAndDelete(product._id);

    if (product.imagePublicId) {
      try {
        await cloudinary.uploader.destroy(product.imagePublicId);
      } catch (error) {
        logger.error(`Error deleting image from cloudinary: ${error.message}`);
      }
    }

    await updateFeaturedProductsCache();

    res.status(200).json({ message: "Product deleted successfully" });
  } catch (error) {
    return next(error);
  }
};

export const getRecommendedProducts = async (req, res, next) => {
  try {
    const products = await Product.aggregate([
      {
        $sample: { size: 4 },
      },
      {
        $project: {
          _id: 1,
          name: 1,
          image: 1,
          price: 1,
          sizes: 1,
        },
      },
    ]);

    res.json(products);
  } catch (error) {
    return next(error);
  }
};

export const getSearchedProducts = async (req, res, next) => {
  try {
    const { query = "", sort } = req.query;
    const { page, limit, skip } = parsePagination(
      req.query.page,
      req.query.limit,
      10,
    );

    const safeQuery = escapeRegex(query.trim());

    const sortOption =
      sort === "price-low"
        ? { price: 1 }
        : sort === "price-high"
          ? { price: -1 }
          : { createdAt: -1 };

    const filter = {
      $or: [
        { name: { $regex: safeQuery, $options: "i" } },
        { category: { $regex: safeQuery, $options: "i" } },
      ],
    };

    const [searchResult, total] = await Promise.all([
      Product.find(filter, {
        _id: 1,
        name: 1,
        image: 1,
        price: 1,
        sizes: 1,
      })
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.status(200).json({
      searchResult,
      page,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const { page, limit, skip } = parsePagination(
      req.query.page,
      req.query.limit,
      5,
    );

    const [orders, totalOrders] = await Promise.all([
      Order.find({ user: userId })
        .select(
          "_id products totalAmount shippingAddress paymentMethod paymentStatus createdAt",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments({ user: userId }),
    ]);

    res.status(200).json({
      success: true,
      page,
      totalPages: Math.ceil(totalOrders / limit),
      totalOrders,
      orders,
    });
  } catch (error) {
    return next(error);
  }
};

export const getProductsByCategory = async (req, res, next) => {
  const { category = "", sort } = req.query;
  const { page, limit, skip } = parsePagination(
    req.query.page,
    req.query.limit,
    10,
  );

  let sortOption = { createdAt: -1 };
  if (sort === "price-low") sortOption = { price: 1 };
  if (sort === "price-high") sortOption = { price: -1 };

  try {
    const [products, total] = await Promise.all([
      Product.find(
        { category },
        { _id: 1, name: 1, image: 1, price: 1, sizes: 1 },
      )
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments({ category }),
    ]);

    res.json({
      products,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return next(error);
  }
};

export const getFeaturedProducts = async (req, res, next) => {
  try {
    try {
      const cached = await redis.get("featured_products");
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    } catch (error) {
      logger.error(`Redis read error (featured_products): ${error.message}`);
    }

    const featuredProducts = await Product.find(
      { isFeatured: true },
      FEATURED_PROJECTION,
    ).lean();

    try {
      await redis.set("featured_products", JSON.stringify(featuredProducts));
    } catch (error) {
      logger.error(`Redis write error (featured_products): ${error.message}`);
    }

    res.json(featuredProducts);
  } catch (error) {
    return next(error);
  }
};

export const toggleFeaturedProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, "Invalid product ID"));
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: id, seller: req.user._id },
      [{ $set: { isFeatured: { $not: "$isFeatured" } } }],
      {
        new: true,
        projection: { _id: 1, name: 1, image: 1, price: 1, isFeatured: 1 },
      },
    );

    if (!updatedProduct) {
      return next(new ApiError(404, "Product not found"));
    }

    await updateFeaturedProductsCache();

    res.json(updatedProduct);
  } catch (error) {
    return next(error);
  }
};
