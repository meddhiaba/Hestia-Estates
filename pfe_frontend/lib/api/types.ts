export type FieldError = {
  field: string;
  message: string;
  value?: unknown;
  location?: string;
  where?: string;
};

export type ErrorWhere = {
  method?: string;
  path?: string;
};

export type ApiFailure = {
  success: false;
  status: number;
  message: string;
  errors?: FieldError[];
  where?: ErrorWhere;
  error_code?: string;
  stack?: string;
};

export type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type ApiListSuccess<T> = {
  success: true;
  data: T[];
  pagination: Pagination;
};

export type ApiItemSuccess<T> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiResponse<T> = ApiListSuccess<T> | ApiItemSuccess<T> | ApiFailure;

export class ApiError extends Error {
  status: number;
  errors?: FieldError[];
  where?: ErrorWhere;
  errorCode?: string;

  constructor(
    message: string,
    status: number,
    errors?: FieldError[],
    where?: ErrorWhere,
    errorCode?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.where = where;
    this.errorCode = errorCode;
  }
}

