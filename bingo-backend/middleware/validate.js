/**
 * Validates `req.body` against a zod schema. On failure responds with a
 * consistent shape: `{ code, message, errors: [{ field, message }] }`.
 * The body is left as sent so controllers keep their current behavior.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (result.success) return next();

  const errors = result.error.issues.map((issue) => ({
    field: issue.path.join(".") || null,
    message: issue.message,
  }));
  return res.status(400).json({
    code: "VALIDATION_ERROR",
    message: errors[0]?.message || "Datos no válidos",
    errors,
  });
};
