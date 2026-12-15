import { ApiError } from '../utils/ApiError.js';

/** Turns a ZodError into { field: firstMessage } for form display. */
export function zodDetails(error) {
  const details = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!details[key]) details[key] = issue.message;
  }
  return details;
}

/**
 * Validates req.body against a zod schema and replaces it with the parsed,
 * trimmed, type-coerced result. Unknown fields are stripped.
 */
export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) throw new ApiError(400, 'Please check the highlighted fields', zodDetails(result.error));
  req.body = result.data;
  next();
};
