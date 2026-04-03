import type {
  AuditFinding,
  AuditFindingPayload,
  ControlDetail,
  ControlPayload,
  ControlSummary,
  DashboardData,
  EvidenceRequest,
  EvidenceRequestPayload,
} from "./types";

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getDashboard() {
  return request<DashboardData>("/api/dashboard");
}

export function getControls() {
  return request<ControlSummary[]>("/api/controls");
}

export function getControl(id: number) {
  return request<ControlDetail>(`/api/controls/${id}`);
}

export function createControl(payload: ControlPayload) {
  return request<ControlDetail>("/api/controls", { method: "POST", body: JSON.stringify(payload) });
}

export function updateControl(id: number, payload: ControlPayload) {
  return request<ControlDetail>(`/api/controls/${id}`, { method: "PUT", body: JSON.stringify(payload) });
}

export function deleteControl(id: number) {
  return request<{ ok: true }>(`/api/controls/${id}`, { method: "DELETE" });
}

export function getEvidenceRequests() {
  return request<EvidenceRequest[]>("/api/evidence-requests");
}

export function createEvidenceRequest(payload: EvidenceRequestPayload) {
  return request<EvidenceRequest[]>("/api/evidence-requests", { method: "POST", body: JSON.stringify(payload) });
}

export function updateEvidenceRequest(id: number, payload: EvidenceRequestPayload) {
  return request<EvidenceRequest[]>(`/api/evidence-requests/${id}`, { method: "PUT", body: JSON.stringify(payload) });
}

export function deleteEvidenceRequest(id: number) {
  return request<EvidenceRequest[]>(`/api/evidence-requests/${id}`, { method: "DELETE" });
}

export function getFindings() {
  return request<AuditFinding[]>("/api/findings");
}

export function createFinding(payload: AuditFindingPayload) {
  return request<AuditFinding[]>("/api/findings", { method: "POST", body: JSON.stringify(payload) });
}

export function updateFinding(id: number, payload: AuditFindingPayload) {
  return request<AuditFinding[]>(`/api/findings/${id}`, { method: "PUT", body: JSON.stringify(payload) });
}

export function deleteFinding(id: number) {
  return request<AuditFinding[]>(`/api/findings/${id}`, { method: "DELETE" });
}
