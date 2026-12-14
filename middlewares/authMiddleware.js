const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");

// Authentication
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("You Are Not Logged In", 401);
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    throw new AppError("Invalid or Expired Token", 401);
  }
};

// Authorization
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(
        "You Do Not Have Permission To Perform This Action",
        403,
      );
    }

    next();
  };
};

module.exports = {
  protect,
  restrictTo,
};
