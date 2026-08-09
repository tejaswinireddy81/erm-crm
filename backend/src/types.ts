export type Role = "Admin" | "Sales" | "Warehouse" | "Accounts";

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  name: string;
}

// Thin custom error so route handlers can just `throw new ApiError(400, "...")`
// and the central error handler will turn it into the right HTTP response.
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
