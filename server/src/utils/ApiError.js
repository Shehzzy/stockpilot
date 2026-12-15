/** Error with an HTTP status. Thrown anywhere; formatted by middleware/error.js. */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // optional { field: message } map for forms
  }
}

export const notFound = (what = 'Resource') => new ApiError(404, `${what} not found`);
export const badRequest = (message, details) => new ApiError(400, message, details);
export const forbidden = (message = 'You do not have permission to do this') => new ApiError(403, message);
