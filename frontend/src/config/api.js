import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1",
  timeout: 30000,
  withCredentials: true,
});
let token = "";
let refreshing;
export function setToken(value) {
  token = value;
}
export function refresh() {
  if (!refreshing)
    refreshing = api
      .post("/auth/refresh")
      .then(({ data }) => setToken(data.data.accessToken))
      .finally(() => {
        refreshing = null;
      });
  return refreshing;
}
api.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    if (
      error.response?.data?.error?.code === "TOKEN_EXPIRED" &&
      !request.retried
    ) {
      request.retried = true;
      try {
        await refresh();
      } catch (failure) {
        if (failure.response?.status === 401)
          window.dispatchEvent(new Event("session-ended"));
        throw failure;
      }
      return api(request);
    }
    throw error;
  },
);
export function errorText(error) {
  const apiError = error.response?.data?.error;
  const details = apiError?.details
    ?.map((item) => item.message)
    .filter(Boolean);
  return details?.length
    ? details.join(". ")
    : apiError?.message || error.message || "Request failed.";
}
export async function download(path, filename, params) {
  const response = await api.get(path, { params, responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
