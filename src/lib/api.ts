/** Tiny fetch helpers for the browser. */

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Session expired: go back to the login page.
    if (response.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth/")) {
      window.location.href = "/login";
    }
    throw new ApiError(data.error ?? "Something went wrong.", response.status, data.fields);
  }
  return data as T;
}

export type OrderStatus = "PENDING" | "DELIVERED" | "CANCELLED";

export type Summary = {
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalCustomers: number;
};

export type CustomerRow = {
  id: number;
  name: string;
  phone: string;
  email: string;
  orderCount: number;
  lastOrder: { orderNumber: string; status: OrderStatus; placedAt: string } | null;
};

export type CustomerListResponse = {
  customers: CustomerRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type CustomerDetailResponse = {
  customer: {
    id: number;
    name: string;
    phone: string;
    email: string;
    address: string | null;
    joinedAt: string;
  };
  stats: {
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalSpent: number;
  };
  orders: {
    id: number;
    orderNumber: string;
    status: OrderStatus;
    totalAmount: number;
    itemsSummary: string;
    placedAt: string;
  }[];
};
