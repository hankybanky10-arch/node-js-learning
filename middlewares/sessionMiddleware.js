
const AppError = require("../utils/AppError");

// حماية Routes باستخدام Sessions
const protectSession = (req, res, next) => {
  if (!req.session.user) {
    throw new AppError("You Are Not Logged In", 401);
  }

  req.user = req.session.user;

  next();
};

module.exports = {
  protectSession,
};
