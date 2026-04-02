export interface CanonicalErrorDetail {
  field?: string
  message: string
}

export interface CanonicalErrorBody {
  code: string
  message: string
  details?: ReadonlyArray<CanonicalErrorDetail>
}

export interface CanonicalErrorResponse {
  error: CanonicalErrorBody
  traceId?: string
  timestamp?: string
  path?: string
}
