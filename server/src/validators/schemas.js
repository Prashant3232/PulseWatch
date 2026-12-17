const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Enter a valid email address');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

const monitorSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  url: z.string().trim().url('Enter a valid URL')
    .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://'),
  method: z.enum(['GET', 'HEAD']).default('GET'),
  intervalSec: z.union([z.literal(30), z.literal(60), z.literal(300), z.literal(600)]).default(60),
  timeoutMs: z.number().int().min(1000).max(30000).default(8000),
  expectedStatus: z.number().int().min(100).max(599).nullable().optional(),
});

const monitorUpdateSchema = monitorSchema.partial();
const pauseSchema = z.object({ isPaused: z.boolean() });

module.exports = { registerSchema, loginSchema, monitorSchema, monitorUpdateSchema, pauseSchema };
