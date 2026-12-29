export function createSessions(env: { ADMIN_PASSWORD?: string; CONVEX_WRITE_SECRET?: string }): {
  isPassword: (password: unknown) => boolean;
  create: () => string;
  isValid: (token: string) => boolean;
  end: (token: string) => void;
};
