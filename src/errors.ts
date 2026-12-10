import type { ApiErrorBody, DeepcrawlStatusResponse } from './types.js';

export class Search1APIError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class Search1APIConfigurationError extends Search1APIError {}

export class APIConnectionError extends Search1APIError {}

export class APITimeoutError extends APIConnectionError {}

export class APIStatusError extends Search1APIError {
  readonly body?: ApiErrorBody;
  readonly headers: Headers;
  readonly requestId?: string;
  readonly status: number;
  /**
   * Machine-readable error type, when the API sends one. The Social Media
   * API and the E-commerce API answer `invalid_params`, `not_found`,
   * `unknown_endpoint` or `upstream_unavailable`.
   */
  readonly type?: string;

  constructor(
    message: string,
    status: number,
    headers: Headers,
    body?: ApiErrorBody
  ) {
    super(message);
    this.status = status;
    this.headers = headers;
    this.body = body;
    this.requestId = headers.get('x-request-id') ?? undefined;
    this.type = errorDetail(body)?.type;
  }
}

export class BadRequestError extends APIStatusError {}
export class AuthenticationError extends APIStatusError {}
export class PaymentRequiredError extends APIStatusError {}
export class NotFoundError extends APIStatusError {}
export class UnprocessableEntityError extends APIStatusError {}
export class RateLimitError extends APIStatusError {}
export class InternalServerError extends APIStatusError {}

export class DeepcrawlFailedError extends Search1APIError {
  readonly response: DeepcrawlStatusResponse;

  constructor(response: DeepcrawlStatusResponse) {
    super(
      response.error ||
        response.message ||
        `Deepcrawl task ${response.taskId} failed`
    );
    this.response = response;
  }
}

export class DeepcrawlTimeoutError extends Search1APIError {
  readonly taskId: string;

  constructor(taskId: string, timeoutMs: number) {
    super(`Deepcrawl task ${taskId} did not finish within ${timeoutMs}ms`);
    this.taskId = taskId;
  }
}

/** The `error` object of `{ success: false, error: { type, message } }`. */
function errorDetail(
  body?: ApiErrorBody
): { type?: string; message?: string } | undefined {
  const error = body?.error;
  if (typeof error !== 'object' || error === null) return undefined;
  return {
    type: typeof error.type === 'string' ? error.type : undefined,
    message: typeof error.message === 'string' ? error.message : undefined,
  };
}

export function apiStatusError(
  status: number,
  headers: Headers,
  body?: ApiErrorBody
): APIStatusError {
  const message =
    errorDetail(body)?.message ||
    body?.message ||
    body?.detail ||
    (typeof body?.error === 'string' ? body.error : undefined) ||
    body?.title ||
    `Search1API request failed with status ${status}`;
  const ErrorClass =
    status === 400
      ? BadRequestError
      : status === 401
        ? AuthenticationError
        : status === 402
          ? PaymentRequiredError
          : status === 404
            ? NotFoundError
            : status === 422
              ? UnprocessableEntityError
              : status === 429
                ? RateLimitError
                : status >= 500
                  ? InternalServerError
                  : APIStatusError;

  return new ErrorClass(message, status, headers, body);
}
