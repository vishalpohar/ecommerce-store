import User from "../models/user.model.js";
import { redis } from "../lib/redis.js";
import jwt from "jsonwebtoken";
import {
  generateTokens,
  storeRefreshToken,
  setCookies,
} from "../utils/auth.utils.js";
import ApiError from "../utils/ApiError.js";
import logger from "../utils/logger.js";

const isProd = process.env.NODE_ENV === "production";
const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STRONG_PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export const signup = async (req, res, next) => {
  const { name, email, password, role } = req.body;
  try {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
      return next(
        new ApiError(
          400,
          "Please enter a valid email address (e.g., user@example.com).",
        ),
      );
    }

    const userExists = await User.findOne({ email: normalizedEmail });

    if (userExists) return next(new ApiError(400, "User already exists"));

    if (!password || !STRONG_PASSWORD_PATTERN.test(password)) {
      return next(
        new ApiError(
          400,
          "Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.",
        ),
      );
    }

    const user = await User.create({
      name: name?.trim(),
      email: normalizedEmail,
      password,
      role,
    });

    const { accessToken, refreshToken } = generateTokens(user._id);
    await storeRefreshToken(user._id, refreshToken);

    setCookies(res, accessToken, refreshToken);

    res.status(201).json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      message: "You have signed up successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return next(new ApiError(400, "Email and password are required"));
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (user && (await user.comparePassword(password))) {
      const { accessToken, refreshToken } = generateTokens(user._id);

      await storeRefreshToken(user._id, refreshToken);
      setCookies(res, accessToken, refreshToken);

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      });
    } else {
      return next(new ApiError(400, "Invalid email or password"));
    }
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(
          refreshToken,
          process.env.REFRESH_TOKEN_SECRET,
        );
        await redis.del(`refresh_token:${decoded.userId}`);
      } catch (err) {
        logger.warn(`Logout refresh token cleanup skipped: ${err.message}`);
      }
    }

    const cookieOptions = {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    };

    res.clearCookie("accessToken", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res
        .status(401)
        .json({ success: false, message: "No refresh token provided" });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
      return res
        .status(401)
        .json({ success: false, message: "Invalid refresh token" });
    }

    const storedToken = await redis.get(`refresh_token:${decoded.userId}`);

    if (storedToken !== refreshToken) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid refresh token provided" });
    }

    const accessToken = jwt.sign(
      { userId: decoded.userId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "15m" },
    );

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 15 * 60 * 1000,
    });

    res.json({ success: true, message: "Token refresh successfully" });
  } catch (error) {
    return next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    let user = req.user;
    user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    res.json(user);
  } catch (error) {
    return next(error);
  }
};
