const BASE_URL = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

export interface User {
  id: number;
  name: string;
  email: string;
  role: "Admin" | "Sales" | "Warehouse" | "Accounts";
}

function getToken() {
  return localStorage.getItem("token");
}

export function getUser(): User | null {
  const raw = localStorage.getItem("user");
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(token: string, user: User) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    clearSession();
    window.location.href = "/login";
    throw new Error("Session expired");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (email: string, password: string) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

  listCustomers: (params: Record<string, string> = {}) =>
    request(`/customers?${new URLSearchParams(params)}`),
  getCustomer: (id: number | string) => request(`/customers/${id}`),
  createCustomer: (body: any) => request("/customers", { method: "POST", body: JSON.stringify(body) }),
  updateCustomer: (id: number | string, body: any) =>
    request(`/customers/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  addFollowup: (id: number | string, note: string) =>
    request(`/customers/${id}/followups`, { method: "POST", body: JSON.stringify({ note }) }),

  listProducts: (params: Record<string, string> = {}) =>
    request(`/products?${new URLSearchParams(params)}`),
  getProduct: (id: number | string) => request(`/products/${id}`),
  createProduct: (body: any) => request("/products", { method: "POST", body: JSON.stringify(body) }),
  updateProduct: (id: number | string, body: any) =>
    request(`/products/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  addStockMovement: (id: number | string, body: any) =>
    request(`/products/${id}/stock-movements`, { method: "POST", body: JSON.stringify(body) }),
  getStockMovements: (id: number | string) => request(`/products/${id}/stock-movements`),

  listChallans: (params: Record<string, string> = {}) =>
    request(`/challans?${new URLSearchParams(params)}`),
  getChallan: (id: number | string) => request(`/challans/${id}`),
  createChallan: (body: any) => request("/challans", { method: "POST", body: JSON.stringify(body) }),
  confirmChallan: (id: number | string) => request(`/challans/${id}/confirm`, { method: "PUT" }),
  cancelChallan: (id: number | string) => request(`/challans/${id}/cancel`, { method: "PUT" }),
};
