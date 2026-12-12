import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import Coupon from "../models/coupon.model.js";
import Address from "../models/address.model.js";

import { stripe } from "../lib/stripe.js";

import ApiError from "../utils/ApiError.js";
import { createOrderImage } from "../utils/createOrderImage.js";
import logger from "../utils/logger.js";

export const createCheckoutSession = async (req, res, next) => {
  try {
    const { products, couponCode, addressId } = req.body;

    if (!Array.isArray(products) || products.length === 0) {
      return next(new ApiError(400, "Invalid or empty products array"));
    }

    if (!addressId) {
      throw new ApiError(400, "Shipping address is required");
    }

    // 2. Get the user's saved address
    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id,
    }).lean();

    if (!address) {
      throw new ApiError(404, "Shipping address not found");
    }

    const productIds = products.map((item) => item._id);
    const uniqueProductIds = new Set(productIds.map((id) => id.toString()));

    if (uniqueProductIds.size !== productIds.length) {
      throw new ApiError(400, "Duplicate products are not allowed");
    }
    const dbProducts = await Product.find({ _id: { $in: productIds } }).lean();

    if (dbProducts.length !== productIds.length) {
      return next(new ApiError(404, "One or more products not found"));
    }

    const productMap = new Map(
      dbProducts.map((product) => [product._id.toString(), product]),
    );

    const orderProducts = products.map((item) => {
      const product = productMap.get(item._id.toString());
      const quantity = Number(item.quantity);
      const size = item.size || "One Size";

      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        throw new ApiError(400, "Invalid product quantity");
      }

      if (!product.image) {
        throw new ApiError(400, `Product image missing: ${product.name}`);
      }

      return {
        product: product._id,
        name: product.name,
        image: product.image,
        imagePublicId: null,
        seller: product.seller,
        quantity,
        size,
        price: product.price,
        itemTotal: product.price * quantity,
      };
    });

    let totalAmount = 0;

    const lineItems = orderProducts.map((product) => {
      const amount = Math.round(product.price * 100);
      totalAmount += amount * product.quantity;

      return {
        price_data: {
          currency: "inr",
          product_data: {
            name:
              product.size && product.size !== "One Size"
                ? `${product.name} (Size: ${product.size})`
                : product.name,
            images: [product.image],
          },
          unit_amount: amount,
        },
        quantity: product.quantity || 1,
      };
    });

    let coupon = null;

    if (couponCode) {
      coupon = await Coupon.findOne({
        code: couponCode,
        userId: req.user._id,
        isActive: true,
        expirationDate: { $gt: new Date() },
      });

      if (coupon) {
        totalAmount -= Math.round(
          (totalAmount * coupon.discountPercentage) / 100,
        );
      }
    }

    const productsMetadata = JSON.stringify(
      orderProducts.map(({ product, quantity, size }) => ({
        p: product.toString(),
        q: quantity,
        s: size,
      })),
    );

    if (productsMetadata.length > 500) {
      throw new ApiError(400, "Too many products in checkout");
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      currency: "inr",
      success_url: `${process.env.CLIENT_URL}/purchase-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/purchase-cancel`,
      discounts: coupon
        ? [{ coupon: await createStripeCoupon(coupon.discountPercentage) }]
        : [],

      metadata: {
        userId: req.user._id.toString(),
        addressId: address._id.toString(),
        couponCode: coupon?.code ?? "",
        products: productsMetadata,
      },
    });

    res.status(200).json({ id: session.id, totalAmount: totalAmount / 100 });
  } catch (error) {
    return next(error);
  }
};

/**
 * Shared idempotent order fulfillment called by both checkoutSuccess and stripeWebhook.
 */
async function fulfillCheckoutSession(session) {
  if (session.payment_status !== "paid") {
    throw new ApiError(400, "Payment not completed");
  }

  const userId = session.metadata?.userId;
  const addressId = session.metadata?.addressId;
  const rawProducts = session.metadata?.products;

  if (!userId || !addressId || !rawProducts) {
    throw new ApiError(400, "Missing checkout session metadata");
  }

  // Fast-path idempotency check
  const existingOrder = await Order.findOne({ stripeSessionId: session.id });
  if (existingOrder) {
    return { order: existingOrder, alreadyProcessed: true };
  }

  const address = await Address.findOne({
    _id: addressId,
    user: userId,
  }).lean();

  if (!address) {
    throw new ApiError(404, "Shipping address not found");
  }

  const requestedProducts = JSON.parse(rawProducts);
  const productIds = requestedProducts.map((item) => item.p);

  const dbProducts = await Product.find({
    _id: { $in: productIds },
  }).lean();

  if (dbProducts.length !== productIds.length) {
    throw new ApiError(404, "One or more products not found");
  }

  const productMap = new Map(
    dbProducts.map((product) => [product._id.toString(), product]),
  );

  const orderProducts = requestedProducts.map((item) => {
    const product = productMap.get(item.p);

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    return {
      product: product._id,
      name: product.name,
      image: product.image,
      imagePublicId: null,
      seller: product.seller,
      quantity: item.q,
      size: item.s || "One Size",
      price: product.price,
      itemTotal: product.price * item.q,
    };
  });

  let order;

  try {
    order = await Order.create({
      user: userId,
      products: orderProducts,
      address: address._id,
      shippingAddress: {
        fullName: address.fullName,
        phone: address.phone,
        addressLine: address.addressLine,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      },
      totalAmount: session.amount_total / 100,
      paymentMethod: "card",
      paymentStatus: "paid",
      stripeSessionId: session.id,
    });
  } catch (error) {
    // Handle concurrent webhook + redirect fulfillment race via unique stripeSessionId index
    if (error.code === 11000) {
      const duplicateOrder = await Order.findOne({
        stripeSessionId: session.id,
      });

      if (duplicateOrder) {
        return { order: duplicateOrder, alreadyProcessed: true };
      }
    }

    throw error;
  }

  // Snapshot each product image into order_images in parallel (non-fatal on transient upload error)
  let imageUpdated = false;
  await Promise.all(
    order.products.map(async (item) => {
      try {
        const orderImage = await createOrderImage(
          item.image,
          order._id,
          item.product,
        );
        item.image = orderImage.image;
        item.imagePublicId = orderImage.publicId;
        imageUpdated = true;
      } catch (err) {
        logger.error(
          `Order image snapshot failed for order ${order._id}, product ${item.product}: ${err.message}`,
        );
      }
    }),
  );

  if (imageUpdated) {
    await order.save();
  }

  if (session.metadata.couponCode) {
    await Coupon.findOneAndUpdate(
      {
        code: session.metadata.couponCode,
        userId,
      },
      { isActive: false },
    );
  }

  if (session.amount_total >= 300000) {
    await createNewCoupon(userId);
  }

  return { order, alreadyProcessed: false };
}

export const checkoutSuccess = async (req, res, next) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return next(new ApiError(400, "Session ID is required"));
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.userId !== req.user._id.toString()) {
      return next(new ApiError(403, "Unauthorized checkout session"));
    }

    const { order, alreadyProcessed } = await fulfillCheckoutSession(session);

    res.status(200).json({
      success: true,
      message: alreadyProcessed
        ? "Order already processed"
        : "Payment successful and order created successfully.",
      orderId: order._id,
      totalAmount: order.totalAmount,
    });
  } catch (error) {
    return next(error);
  }
};

export const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logger.error("STRIPE_WEBHOOK_SECRET is not configured");
    return res.status(500).json({ message: "Webhook secret not configured" });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    logger.error(
      `Stripe webhook signature verification failed: ${err.message}`,
    );
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      if (session.payment_status === "paid") {
        await fulfillCheckoutSession(session);
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    logger.error(
      `Stripe webhook fulfillment error (${event.id}): ${err.message}`,
    );
    // Return 500 so Stripe retries delivery automatically
    return res.status(500).json({ message: "Webhook handler failed" });
  }
};

async function createStripeCoupon(discountPercentage) {
  const coupon = await stripe.coupons.create({
    percent_off: discountPercentage,
    duration: "once",
  });
  return coupon.id;
}

async function createNewCoupon(userId) {
  await Coupon.findOneAndDelete({ userId });

  const couponCode =
    "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase();

  const newCoupon = new Coupon({
    code: couponCode,
    discountPercentage: 10,
    expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    userId,
  });
  await newCoupon.save();

  return newCoupon;
}