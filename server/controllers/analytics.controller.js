import {
  getAnalyticsData,
  getDailySalesData,
} from "../utils/analytics.utils.js";

const RANGE_DAYS = { "7d": 7, "30d": 30, "90d": 90 };

export const getStats = async (req, res, next) => {
  try {
    const sellerId = req.user._id;
    const duration = RANGE_DAYS[req.query.range] ?? 7;
    const timeRange = duration * 24 * 60 * 60 * 1000;

    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - timeRange);

    const [analyticsData, dailySalesData] = await Promise.all([
      getAnalyticsData(sellerId, startDate, endDate),
      getDailySalesData(sellerId, startDate, endDate),
    ]);

    res.json({
      analyticsData,
      dailySalesData,
    });
  } catch (error) {
    return next(error);
  }
};
