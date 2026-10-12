import { z } from 'zod';

import { citySchema } from './schemas.js';

export const USER_ROLE_OPTIONS = ['CUSTOMER', 'CATERER'] as const;

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

const phoneSchema = z
  .string()
  .regex(/^[0-9+\-\s]{6,20}$/, 'Enter a valid phone number')
  .optional()
  .or(z.literal(''));

export const registerSchema = z
  .object({
    role: z.enum(USER_ROLE_OPTIONS),
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: passwordSchema,
    phone: phoneSchema,
    businessName: z.string().trim().min(2).max(160).optional(),
    baseCity: citySchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === 'CATERER') {
      if (!value.businessName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['businessName'],
          message: 'Enter your business name',
        });
      }
      if (!value.baseCity) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['baseCity'],
          message: 'Select your base city',
        });
      }
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export type LoginInput = z.infer<typeof loginSchema>;
