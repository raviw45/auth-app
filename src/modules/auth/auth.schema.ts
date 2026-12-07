import { z } from "zod";

const credentialsSchema = {
  email: z.string().email(),
  password: z.string().min(8),
};

export const loginSchema = z.object(credentialsSchema);

export const registerSchema = z.object({
  ...credentialsSchema,
  name: z.string().min(1),
});
