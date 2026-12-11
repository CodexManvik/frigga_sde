import { z } from 'zod';

// A minimal span, as exported from OpenTelemetry: the service a span belongs
// to (resource attribute service.name) and its parent span.
const span = z.strictObject({
  traceId: z.string().min(1).max(64),
  spanId: z.string().min(1).max(64),
  parentSpanId: z.string().min(1).max(64).optional(),
  service: z.string().trim().min(1).max(100),
});

export const ingestTracesSchema = z.strictObject({
  spans: z.array(span).min(1).max(5000),
});

export const driftQuerySchema = z.strictObject({
  windowDays: z.coerce.number().int().min(1).max(90).default(7),
});
