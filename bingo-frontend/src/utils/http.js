import axios from "axios";
import useAuthStore from "../../store/authStore";

const API_URL = String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export const getToken = () =>
  typeof localStorage === "undefined" ? null : localStorage.getItem("authToken");

const isApiRequest = (url = "") => !API_URL || String(url).startsWith(API_URL);

/** Adds `Authorization: Bearer <jwt>` to every request sent to our API. */
export const attachToken = (config) => {
  const token = getToken();
  if (token && isApiRequest(config.url)) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};

/** An expired or invalid session logs the user out; ProtectedRoute sends them home. */
export const handleAuthError = (error) => {
  if (error?.response?.status === 401 && error.response.data?.code === "UNAUTHORIZED") {
    useAuthStore.getState().logout();
  }
  return Promise.reject(error);
};

let installed = false;

export function installHttpAuth(client = axios) {
  if (installed && client === axios) return;
  client.interceptors.request.use(attachToken);
  client.interceptors.response.use((response) => response, handleAuthError);
  if (client === axios) installed = true;
}
