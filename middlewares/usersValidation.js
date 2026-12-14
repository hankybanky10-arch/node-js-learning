
const validateRegister = (req, res, next) => {
  const body = req.body || {};
  const { name, email, password } = body;
  const errors = [];

  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 80
  ) {
    errors.push("Name must be between 2 and 80 characters");
  }

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    errors.push("Please provide a valid email address");
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    errors.push("Password must be at least 8 characters and at most 72 bytes");
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: "fail",
      message: "Validation Failed",
      errors,
    });
  }

  req.body.name = name.trim();
  req.body.email = email.trim().toLowerCase();

  next();
};

const validateLogin = (req, res, next) => {
  const body = req.body || {};
  const { email, password } = body;
  const errors = [];

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    errors.push("Please provide a valid email address");
  }

  if (
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    errors.push("Please provide a valid password");
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: "fail",
      message: "Validation Failed",
      errors,
    });
  }

  req.body.email = email.trim().toLowerCase();

  next();
};

module.exports = {
  validateRegister,
  validateLogin,
};
