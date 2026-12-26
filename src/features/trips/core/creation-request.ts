const retryWindow = 24 * 60 * 60 * 1000;

export type CreationRequest = { key: string; body: string; startedAt: number };

// A rejected retry says nothing about the outcome of the first POST.
export async function submitCreation<T extends { status: number }>(
  pending: CreationRequest | null,
  body: string,
  send: (request: CreationRequest) => Promise<T>,
) {
  const request = pending ?? { key: crypto.randomUUID(), body, startedAt: Date.now() };
  if (Date.now() - request.startedAt >= retryWindow || request.body !== body) {
    return { kind: "check", pending: request } as const;
  }

  try {
    const response = await send(request);
    if (response.status === 409) return { kind: "check", pending: request } as const;
    if (response.status === 201 || response.status === 404) {
      return { kind: "response", response, pending: null } as const;
    }
    if ([400, 401, 403].includes(response.status)) {
      return { kind: "response", response, pending } as const;
    }
  } catch {
    // A timeout or a malformed success response can follow a committed write.
  }
  return { kind: "unknown", pending: request } as const;
}
