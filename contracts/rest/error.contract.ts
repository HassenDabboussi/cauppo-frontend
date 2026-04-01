export interface CanonicalErrorDetail {
  field?: string;
  message: string;
}

export interface CanonicalErrorBody {
  code: string;
  message: string;
  details?: ReadonlyArray<CanonicalErrorDetail>;
}

export interface CanonicalErrorResponse {
  error: CanonicalErrorBody;
  traceId: string;
  timestamp: string;
  path: string;
}

export const CONTRACT_NOTES = [
  "Derived from project_management/SYSTEM_ARCHITECTURE.md section 5.2.",
  "The canonical Cauppo HTTP error envelope always uses error.code, error.message, and an optional details array.",
  "Legacy top-level message, top-level error strings, or service-specific errors arrays are documented as non-compliant examples and should not be copied into new consumer adapters.",
].join(" ");