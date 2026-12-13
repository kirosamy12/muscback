export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code:       string,
    message:           string,
    public fields?:    Record<string, string>
  ) {
    super(message)
    this.name = 'AppError'
    Error.captureStackTrace(this, this.constructor)
  }
}
