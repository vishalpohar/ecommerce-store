const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  if (status >= 500) {
    console.error(err);
  } else if (process.env.NODE_ENV !== "production") {
    console.warn(`[${statusCode}] ${err.message}`);
  }

  res.status(err.statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
};

export default errorMiddleware;
