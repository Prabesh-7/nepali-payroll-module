import type { UserRole } from "@/lib/types/employee";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function responseMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object" || !("detail" in payload)) {
    return fallback;
  }

  const { detail } = payload;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String(item.msg)
          : "",
      )
      .filter(Boolean)
      .join(" ");
  }
  return fallback;
}

export async function apiRequest<T>(
  url: string,
  role: UserRole,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-Role", role);
  if (init.body) headers.set("Content-Type", "application/json");

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (response.status === 204) return undefined as T;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (response.ok) {
      throw new ApiError("The server returned an invalid response.", response.status);
    }
    payload = undefined;
  }

  if (!response.ok) {
    throw new ApiError(
      responseMessage(payload, response.statusText || "Request failed"),
      response.status,
    );
  }

  return payload as T;
}
