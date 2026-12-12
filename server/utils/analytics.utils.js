import mongoose from "mongoose";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { getDatesInRange } from "./getDatesInRange.js";

const formatPercentageChange = (current, previous) => {
  if (!previous) return null;
  const pct = ((current - previous) / previous) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
};

export const getAnalyticsData = async (sellerId, startDate, endDate) => {
  const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
  const windowMs = endDate.getTime() - startDate.getTime();
  const prevStartDate = new Date(startDate.getTime() - windowMs);

  const [totalProducts, periodStats] = await Promise.all([
    Product.countDocuments({ seller: sellerObjectId }),
    Order.aggregate([
      {
        $match: {
          "products.seller": sellerObjectId,
          createdAt: { $gte: prevStartDate, $lte: endDate },
        },
      },
      { $unwind: "$products" },
      { $match: { "products.seller": sellerObjectId } },
      {
        $group: {
          _id: null,
          currentSales: {
            $sum: {
              $cond: [
                { $gte: ["$createdAt", startDate] },
                "$products.quantity",
                0,
              ],
            },
          },
          previousSales: {
            $sum: {
              $cond: [
                { $lt: ["$createdAt", startDate] },
                "$products.quantity",
                0,
              ],
            },
          },
          currentRevenue: {
            $sum: {
              $cond: [
                { $gte: ["$createdAt", startDate] },
                "$products.itemTotal",
                0,
              ],
            },
          },
          previousRevenue: {
            $sum: {
              $cond: [
                { $lt: ["$createdAt", startDate] },
                "$products.itemTotal",
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const {
    currentSales = 0,
    previousSales = 0,
    currentRevenue = 0,
    previousRevenue = 0,
  } = periodStats[0] || {};

  return {
    products: totalProducts,
    totalSales: currentSales,
    totalRevenue: currentRevenue,
    salesChange: formatPercentageChange(currentSales, previousSales),
    revenueChange: formatPercentageChange(currentRevenue, previousRevenue),
  };
};

export const getDailySalesData = async (sellerId, startDate, endDate) => {
  try {
    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const dailySalesData = await Order.aggregate([
      {
        $match: {
          createdAt: {
            $gte: startDate,
            $lte: endDate,
          },
        },
      },

      { $unwind: "$products" },

      { $match: { "products.seller": sellerObjectId } },

      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          sales: { $sum: "$products.quantity" },
          revenue: { $sum: "$products.itemTotal" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const dateArray = getDatesInRange(startDate, endDate);

    return dateArray.map((date) => {
      const foundData = dailySalesData.find((item) => item._id === date);
      return {
        date,
        sales: foundData?.sales || 0,
        revenue: foundData?.revenue || 0,
      };
    });
  } catch (error) {
    throw error;
  }
};
