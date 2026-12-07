const errorMiddleware = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  if (statusCode >= 500) {
    console.error("Internal Server Error: ", err);
  }

  res.status(err.statusCode).json({
    success: false,
    message,
  });
};

export default errorMiddleware;
