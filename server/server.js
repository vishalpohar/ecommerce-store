import express from "express";
import "dotenv/config";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";

import authRoutes from "./routes/auth.route.js";
import productRoutes from "./routes/product.route.js";
import cartRoutes from "./routes/cart.route.js";
import wishlistRoutes from "./routes/wishlist.route.js";
import couponRoutes from "./routes/coupon.route.js";
import paymentRoutes from "./routes/payment.route.js";
import analyticsRoutes from "./routes/analytics.route.js";
import addressRoutes from "./routes/address.route.js";
import aiRoutes from "./routes/ai.route.js";

import { stripeWebhook } from "./controllers/payment.controller.js";
import { connectDB } from "./lib/db.js";
import { connectRedis } from "./lib/redis.js";
import errorMiddleware from "./middlewares/error.middleware.js";
import { globalLimiter } from "./middlewares/rateLimiter.js";
import logger from "./utils/logger.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Must be set before express-rate-limit so req.ip resolves client IPs behind Render's proxy
app.set("trust proxy", 1);

// Mount Stripe webhook BEFORE express.json() and globalLimiter so raw body stays intact
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(compression({ threshold: 1024 }));
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(globalLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/ai", aiRoutes);

app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use(errorMiddleware);

async function server() {
  const start = performance.now();

  try {
    await Promise.all([connectDB(), connectRedis()]);

    logger.info(
      `Database connections initialized in ${(
        performance.now() - start
      ).toFixed(2)}ms`,
    );

    app.listen(PORT, () => {
      logger.info(`Server started at http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error(error);
    process.exit(1);
  }
}

server();
