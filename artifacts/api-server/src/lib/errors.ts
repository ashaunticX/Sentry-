export class AppError extends Error {
  constructor(public status: number, public safeMessage: string) {
    super(safeMessage);
  }
}
