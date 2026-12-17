const ApiError = require('../utils/ApiError');

// validate(zodSchema) -> parses req.body, replaces it with the cleaned data or returns 400.
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  req.body = result.data;
  next();
};
