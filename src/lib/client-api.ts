/** Pemanggil API kecil untuk komponen client (dipakai panel admin & kasir). */
export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  let payload: { ok?: boolean; data?: T; error?: string } = {};
  try {
    payload = (await response.json()) as { ok?: boolean; data?: T; error?: string };
  } catch {
    // respons non-JSON (mis. 500 HTML)
  }

  if (!response.ok || !payload.ok) {
    throw new Error(payload.error ?? `Permintaan gagal (${response.status}).`);
  }

  return payload.data as T;
}
