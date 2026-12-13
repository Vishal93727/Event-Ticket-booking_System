/** An error that carries the HTTP status the API should answer with. */
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

const badRequest = (m) => new AppError(400, m);
const unauthorized = (m) => new AppError(401, m);
const forbidden = (m) => new AppError(403, m);
const notFound = (m) => new AppError(404, m);
const conflict = (m) => new AppError(409, m);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
