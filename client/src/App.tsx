import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  ClipboardList,
  FileClock,
  Gauge,
  Plus,
  Radar,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "./components/Badge";
import { MetricCard } from "./components/MetricCard";
import { TrendChart } from "./components/TrendChart";
import {
  createControl,
  createEvidenceRequest,
  createFinding,
  deleteControl,
  deleteEvidenceRequest,
  deleteFinding,
  getControl,
  getControls,
  getDashboard,
  getEvidenceRequests,
  getFindings,
  updateControl,
  updateEvidenceRequest,
  updateFinding,
} from "./lib/api";
import type {
  AuditFinding,
  AuditFindingPayload,
  ControlDetail,
  ControlPayload,
  ControlSummary,
  DashboardData,
  EvidenceRequest,
  EvidenceRequestPayload,
} from "./lib/types";
import { formatDateTime, formatHealthBand, formatLabel, formatRelativeTime, formatShortDate, healthTone } from "./lib/utils";

const defaultControlDraft = (): ControlPayload => ({
  controlId: "",
  framework: "SOC 2",
  owner: "",
  frequency: "monthly",
  status: "planned",
  narrative: "",
});

const defaultEvidenceDraft = (controlDbId = 0): EvidenceRequestPayload => ({
  controlDbId,
  dueDate: new Date(Date.now() + 5 * 24 * 60 * 60_000).toISOString().slice(0, 16),
  requester: "",
  assignee: "",
  status: "requested",
  notes: "",
});

const defaultFindingDraft = (controlDbId: number | null = null, evidenceRequestId: number | null = null): AuditFindingPayload => ({
  title: "",
  severity: "medium",
  controlDbId,
  evidenceRequestId,
  remediationOwner: "",
  targetDate: new Date(Date.now() + 10 * 24 * 60 * 60_000).toISOString().slice(0, 16),
  status: "open",
  details: "",
});

export function App() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [controls, setControls] = useState<ControlSummary[]>([]);
  const [requests, setRequests] = useState<EvidenceRequest[]>([]);
  const [findings, setFindings] = useState<AuditFinding[]>([]);
  const [selectedControlId, setSelectedControlId] = useState<number | null>(null);
  const [selectedControl, setSelectedControl] = useState<ControlDetail | null>(null);
  const [controlMode, setControlMode] = useState<"create" | "edit">("create");
  const [requestMode, setRequestMode] = useState<"create" | number>("create");
  const [findingMode, setFindingMode] = useState<"create" | number>("create");
  const [controlDraft, setControlDraft] = useState<ControlPayload>(defaultControlDraft);
  const [requestDraft, setRequestDraft] = useState<EvidenceRequestPayload>(defaultEvidenceDraft());
  const [findingDraft, setFindingDraft] = useState<AuditFindingPayload>(defaultFindingDraft());

  async function refresh(nextControlId?: number | null) {
    const [dashboardData, controlRows, requestRows, findingRows] = await Promise.all([
      getDashboard(),
      getControls(),
      getEvidenceRequests(),
      getFindings(),
    ]);

    setDashboard(dashboardData);
    setControls(controlRows);
    setRequests(requestRows);
    setFindings(findingRows);

    const activeId = nextControlId ?? selectedControlId ?? controlRows[0]?.id ?? null;
    setSelectedControlId(activeId);

    if (!activeId) {
      setSelectedControl(null);
      setControlMode("create");
      setControlDraft(defaultControlDraft());
      setRequestDraft(defaultEvidenceDraft());
      setFindingDraft(defaultFindingDraft());
      return;
    }

    const detail = await getControl(activeId);
    setSelectedControl(detail);
    setControlDraft({
      controlId: detail.controlId,
      framework: detail.framework,
      owner: detail.owner,
      frequency: detail.frequency,
      status: detail.status,
      narrative: detail.narrative,
    });

    if (requestMode === "create") {
      setRequestDraft(defaultEvidenceDraft(activeId));
    }
    if (findingMode === "create") {
      setFindingDraft(defaultFindingDraft(activeId, detail.evidenceRequests[0]?.id ?? null));
    }
    setControlMode("edit");
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleControlSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (controlMode === "create") {
      const created = await createControl(controlDraft);
      setControlMode("edit");
      await refresh(created.id);
      return;
    }

    if (selectedControlId) {
      await updateControl(selectedControlId, controlDraft);
      await refresh(selectedControlId);
    }
  }

  async function handleRequestSubmit(event: React.FormEvent) {
    event.preventDefault();
    const controlDbId = requestDraft.controlDbId || selectedControlId;
    if (!controlDbId) return;

    const payload = {
      ...requestDraft,
      controlDbId,
      dueDate: new Date(requestDraft.dueDate).toISOString(),
    };

    if (requestMode === "create") {
      await createEvidenceRequest(payload);
    } else {
      await updateEvidenceRequest(requestMode, payload);
    }

    setRequestMode("create");
    setRequestDraft(defaultEvidenceDraft(controlDbId));
    await refresh(controlDbId);
  }

  async function handleFindingSubmit(event: React.FormEvent) {
    event.preventDefault();
    const controlDbId = findingDraft.controlDbId ?? selectedControlId;
    const payload = {
      ...findingDraft,
      controlDbId,
      targetDate: new Date(findingDraft.targetDate).toISOString(),
    };

    if (findingMode === "create") {
      await createFinding(payload);
    } else {
      await updateFinding(findingMode, payload);
    }

    setFindingMode("create");
    setFindingDraft(defaultFindingDraft(controlDbId, selectedControl?.evidenceRequests[0]?.id ?? null));
    await refresh(controlDbId);
  }

  async function handleControlDelete() {
    if (!selectedControlId || !window.confirm("Delete this control and its evidence requests?")) return;
    await deleteControl(selectedControlId);
    setSelectedControlId(null);
    setControlMode("create");
    setControlDraft(defaultControlDraft());
    await refresh(null);
  }

  async function handleRequestDelete(id: number) {
    if (!window.confirm("Delete this evidence request?")) return;
    await deleteEvidenceRequest(id);
    setRequestMode("create");
    setRequestDraft(defaultEvidenceDraft(selectedControlId ?? 0));
    await refresh(selectedControlId);
  }

  async function handleFindingDelete(id: number) {
    if (!window.confirm("Delete this audit finding?")) return;
    await deleteFinding(id);
    setFindingMode("create");
    setFindingDraft(defaultFindingDraft(selectedControlId, selectedControl?.evidenceRequests[0]?.id ?? null));
    await refresh(selectedControlId);
  }

  return (
    <div className="min-h-screen bg-[#071017] text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-[36px] border border-white/10 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.18),_transparent_28%),radial-gradient(circle_at_85%_0%,_rgba(45,212,191,0.16),_transparent_24%),linear-gradient(135deg,_rgba(6,13,21,0.98),_rgba(8,20,31,0.94))] p-7 shadow-[0_30px_100px_rgba(2,8,18,0.5)] sm:p-9">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.42em] text-cyan-300">Nightshift Build 050</p>
              <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">ComplianceCockpit</h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
                Compliance operations cockpit for internal controls, evidence collection, and remediation workstreams.
                Use the register to keep owners current, push requests into action, and track findings before they age
                into audit exceptions.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Chip icon={<FileClock size={16} />} label={`${dashboard?.metrics.overdueRequests ?? 0} overdue`} />
              <Chip icon={<AlertTriangle size={16} />} label={`${dashboard?.metrics.openHighFindings ?? 0} high findings`} />
              <Chip icon={<Radar size={16} />} label={`${dashboard?.metrics.deficientControls ?? 0} watchlist`} />
              <Chip icon={<ShieldCheck size={16} />} label={`${dashboard?.metrics.activeControls ?? 0} active`} />
            </div>
          </div>
        </header>

        <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Overdue Requests"
            value={dashboard?.metrics.overdueRequests ?? 0}
            note="Evidence work items already beyond due date and requiring owner follow-up."
          />
          <MetricCard
            label="Open High Findings"
            value={dashboard?.metrics.openHighFindings ?? 0}
            note="High and critical findings still open, in progress, or under monitoring."
          />
          <MetricCard
            label="Deficient Controls"
            value={dashboard?.metrics.deficientControls ?? 0}
            note="Controls in deficient or needs-review status that need intervention."
          />
          <MetricCard
            label="Active Controls"
            value={dashboard?.metrics.activeControls ?? 0}
            note="Controls operating on cadence with current ownership and workflow coverage."
          />
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-2">
          <TrendChart
            title="Controls by Framework"
            description="Coverage spread across the current internal control inventory."
            data={dashboard?.controlsByFramework ?? []}
          />
          <TrendChart
            title="Controls by Status"
            description="Current operating condition of the registered control estate."
            data={(dashboard?.controlsByStatus ?? []).map((entry) => ({ ...entry, label: formatLabel(entry.label) }))}
          />
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-6">
            <Panel
              title="Control Register"
              description="Control CRUD with health scoring, ownership, and linked workstream counts."
              actions={
                <button
                  className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/20"
                  onClick={() => {
                    setSelectedControlId(null);
                    setSelectedControl(null);
                    setControlMode("create");
                    setControlDraft(defaultControlDraft());
                    setRequestMode("create");
                    setRequestDraft(defaultEvidenceDraft());
                    setFindingMode("create");
                    setFindingDraft(defaultFindingDraft());
                  }}
                  type="button"
                >
                  <Plus size={16} />
                  New control
                </button>
              }
            >
              <div className="grid gap-3">
                {controls.map((control) => (
                  <button
                    key={control.id}
                    type="button"
                    onClick={() => {
                      setSelectedControlId(control.id);
                      setRequestMode("create");
                      setFindingMode("create");
                      void refresh(control.id);
                    }}
                    className={`rounded-[24px] border px-5 py-4 text-left transition ${
                      selectedControlId === control.id
                        ? "border-cyan-300/40 bg-cyan-400/10 shadow-[0_16px_40px_rgba(8,145,178,0.14)]"
                        : "border-white/8 bg-white/[0.035] hover:border-white/15 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold text-white">{control.controlId}</h3>
                          <Badge tone={control.framework}>{control.framework}</Badge>
                          <Badge tone={control.status}>{formatLabel(control.status)}</Badge>
                          <Badge tone={healthTone(control.healthScore)}>{formatHealthBand(control.healthScore)}</Badge>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-300">{control.narrative}</p>
                      </div>
                      <div className="min-w-[180px] space-y-1 text-sm text-slate-300">
                        <p>Owner: {control.owner}</p>
                        <p>Frequency: {formatLabel(control.frequency)}</p>
                        <p>Health score: {control.healthScore}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs uppercase tracking-[0.22em] text-slate-400">
                      <span>{control.openRequestCount} open requests</span>
                      <span>{control.overdueRequestCount} overdue</span>
                      <span>{control.openFindingCount} open findings</span>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>

            <div className="grid gap-6 xl:grid-cols-2">
              <Panel title="Evidence Requests" description="Workflow queue linked to control owners and due dates.">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-xs uppercase tracking-[0.24em] text-slate-500">
                      <tr>
                        <th className="pb-3">Control</th>
                        <th className="pb-3">Due</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {requests.map((request) => (
                        <tr key={request.id} className="align-top">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-white">{request.controlId}</p>
                            <p className="text-slate-400">{request.assignee}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <p>{formatShortDate(request.dueDate)}</p>
                            <p className="text-slate-500">{formatRelativeTime(request.dueDate)}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <Badge tone={request.status}>{formatLabel(request.status)}</Badge>
                          </td>
                          <td className="py-3">
                            <button
                              type="button"
                              className="text-cyan-200 hover:text-white"
                              onClick={() => {
                                setSelectedControlId(request.controlDbId);
                                setRequestMode(request.id);
                                setRequestDraft({
                                  controlDbId: request.controlDbId,
                                  dueDate: new Date(request.dueDate).toISOString().slice(0, 16),
                                  requester: request.requester,
                                  assignee: request.assignee,
                                  status: request.status,
                                  notes: request.notes,
                                });
                                void refresh(request.controlDbId);
                              }}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel title="Audit Findings" description="Tracker for active issues and remediation ownership.">
                <div className="space-y-3">
                  {findings.map((finding) => (
                    <div key={finding.id} className="rounded-[22px] border border-white/8 bg-white/[0.035] p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-white">{finding.title}</h3>
                        <Badge tone={finding.severity}>{finding.severity}</Badge>
                        <Badge tone={finding.status}>{formatLabel(finding.status)}</Badge>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-300">{finding.details}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-400">
                        <span>{finding.controlId ?? "No control link"}</span>
                        <span>Owner: {finding.remediationOwner}</span>
                        <span>Target: {formatShortDate(finding.targetDate)}</span>
                        <button
                          type="button"
                          className="text-cyan-200 hover:text-white"
                          onClick={() => {
                            setSelectedControlId(finding.controlDbId);
                            setFindingMode(finding.id);
                            setFindingDraft({
                              title: finding.title,
                              severity: finding.severity,
                              controlDbId: finding.controlDbId,
                              evidenceRequestId: finding.evidenceRequestId,
                              remediationOwner: finding.remediationOwner,
                              targetDate: new Date(finding.targetDate).toISOString().slice(0, 16),
                              status: finding.status,
                              details: finding.details,
                            });
                            void refresh(finding.controlDbId ?? undefined);
                          }}
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <Panel title="Watchlist" description="Most at-risk controls by current health score.">
                <div className="space-y-3">
                  {(dashboard?.atRiskControls ?? []).map((control) => (
                    <div key={control.id} className="rounded-[22px] border border-white/8 bg-white/[0.035] p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-white">{control.controlId}</h3>
                        <Badge tone={control.framework}>{control.framework}</Badge>
                        <Badge tone={healthTone(control.healthScore)}>{formatHealthBand(control.healthScore)}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-400">
                        <span>{control.owner}</span>
                        <span>{formatLabel(control.status)}</span>
                        <span>{control.overdueRequestCount} overdue requests</span>
                        <span>{control.openFindingCount} open findings</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel title="Timeline" description="Recent compliance events across controls, requests, and findings.">
                <div className="space-y-3">
                  {(dashboard?.timeline ?? []).map((event) => (
                    <div key={event.id} className="rounded-[22px] border border-white/8 bg-slate-950/45 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={event.eventType}>{formatLabel(event.eventType)}</Badge>
                        <span className="text-sm text-slate-400">{formatDateTime(event.createdAt)}</span>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-slate-200">{event.details}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.24em] text-slate-500">{event.actor}</p>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>

          <div className="space-y-6">
            <Panel
              title={controlMode === "create" ? "Create Control" : "Edit Control"}
              description="Register the control statement, ownership, cadence, and current operating status."
            >
              <form className="space-y-4" onSubmit={handleControlSubmit}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Control ID">
                    <input className={inputClassName} value={controlDraft.controlId} onChange={(event) => setControlDraft((current) => ({ ...current, controlId: event.target.value }))} />
                  </Field>
                  <Field label="Owner">
                    <input className={inputClassName} value={controlDraft.owner} onChange={(event) => setControlDraft((current) => ({ ...current, owner: event.target.value }))} />
                  </Field>
                  <Field label="Framework">
                    <select className={inputClassName} value={controlDraft.framework} onChange={(event) => setControlDraft((current) => ({ ...current, framework: event.target.value as ControlPayload["framework"] }))}>
                      {["SOC 2", "ISO 27001", "NIST CSF", "PCI DSS", "HIPAA"].map((framework) => (
                        <option key={framework} value={framework}>
                          {framework}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Frequency">
                    <select className={inputClassName} value={controlDraft.frequency} onChange={(event) => setControlDraft((current) => ({ ...current, frequency: event.target.value as ControlPayload["frequency"] }))}>
                      {["daily", "weekly", "monthly", "quarterly", "annual"].map((frequency) => (
                        <option key={frequency} value={frequency}>
                          {formatLabel(frequency)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Status">
                  <select className={inputClassName} value={controlDraft.status} onChange={(event) => setControlDraft((current) => ({ ...current, status: event.target.value as ControlPayload["status"] }))}>
                    {["planned", "active", "needs-review", "deficient"].map((status) => (
                      <option key={status} value={status}>
                        {formatLabel(status)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Narrative">
                  <textarea className={`${inputClassName} min-h-28`} value={controlDraft.narrative} onChange={(event) => setControlDraft((current) => ({ ...current, narrative: event.target.value }))} />
                </Field>
                <div className="flex flex-wrap gap-3">
                  <button className={primaryButtonClassName} type="submit">
                    {controlMode === "create" ? "Create control" : "Save control"}
                  </button>
                  {controlMode === "edit" && selectedControlId ? (
                    <button className={dangerButtonClassName} onClick={handleControlDelete} type="button">
                      <Trash2 size={16} />
                      Delete
                    </button>
                  ) : null}
                </div>
              </form>
            </Panel>

            <Panel
              title={requestMode === "create" ? "Create Evidence Request" : "Edit Evidence Request"}
              description="Track evidence collection with due dates, requesters, and assignees."
            >
              <form className="space-y-4" onSubmit={handleRequestSubmit}>
                <Field label="Linked control">
                  <select className={inputClassName} value={requestDraft.controlDbId} onChange={(event) => setRequestDraft((current) => ({ ...current, controlDbId: Number(event.target.value) }))}>
                    <option value={0}>Select control</option>
                    {controls.map((control) => (
                      <option key={control.id} value={control.id}>
                        {control.controlId} · {control.framework}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Due date">
                    <input className={inputClassName} type="datetime-local" value={requestDraft.dueDate} onChange={(event) => setRequestDraft((current) => ({ ...current, dueDate: event.target.value }))} />
                  </Field>
                  <Field label="Status">
                    <select className={inputClassName} value={requestDraft.status} onChange={(event) => setRequestDraft((current) => ({ ...current, status: event.target.value as EvidenceRequest["status"] }))}>
                      {["draft", "requested", "in-review", "fulfilled", "overdue"].map((status) => (
                        <option key={status} value={status}>
                          {formatLabel(status)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Requester">
                    <input className={inputClassName} value={requestDraft.requester} onChange={(event) => setRequestDraft((current) => ({ ...current, requester: event.target.value }))} />
                  </Field>
                  <Field label="Assignee">
                    <input className={inputClassName} value={requestDraft.assignee} onChange={(event) => setRequestDraft((current) => ({ ...current, assignee: event.target.value }))} />
                  </Field>
                </div>
                <Field label="Notes">
                  <textarea className={`${inputClassName} min-h-24`} value={requestDraft.notes} onChange={(event) => setRequestDraft((current) => ({ ...current, notes: event.target.value }))} />
                </Field>
                <div className="flex flex-wrap gap-3">
                  <button className={primaryButtonClassName} type="submit">
                    {requestMode === "create" ? "Create request" : "Save request"}
                  </button>
                  {requestMode !== "create" ? (
                    <button className={dangerButtonClassName} onClick={() => void handleRequestDelete(requestMode)} type="button">
                      <Trash2 size={16} />
                      Delete
                    </button>
                  ) : null}
                </div>
              </form>
            </Panel>

            <Panel
              title={findingMode === "create" ? "Create Audit Finding" : "Edit Audit Finding"}
              description="Log severity, optional control/request links, and remediation ownership."
            >
              <form className="space-y-4" onSubmit={handleFindingSubmit}>
                <Field label="Title">
                  <input className={inputClassName} value={findingDraft.title} onChange={(event) => setFindingDraft((current) => ({ ...current, title: event.target.value }))} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Severity">
                    <select className={inputClassName} value={findingDraft.severity} onChange={(event) => setFindingDraft((current) => ({ ...current, severity: event.target.value as AuditFinding["severity"] }))}>
                      {["low", "medium", "high", "critical"].map((severity) => (
                        <option key={severity} value={severity}>
                          {severity}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status">
                    <select className={inputClassName} value={findingDraft.status} onChange={(event) => setFindingDraft((current) => ({ ...current, status: event.target.value as AuditFinding["status"] }))}>
                      {["open", "in-progress", "monitoring", "remediated", "closed"].map((status) => (
                        <option key={status} value={status}>
                          {formatLabel(status)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Linked control">
                    <select className={inputClassName} value={findingDraft.controlDbId ?? 0} onChange={(event) => setFindingDraft((current) => ({ ...current, controlDbId: Number(event.target.value) || null }))}>
                      <option value={0}>No linked control</option>
                      {controls.map((control) => (
                        <option key={control.id} value={control.id}>
                          {control.controlId}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Linked request">
                    <select className={inputClassName} value={findingDraft.evidenceRequestId ?? 0} onChange={(event) => setFindingDraft((current) => ({ ...current, evidenceRequestId: Number(event.target.value) || null }))}>
                      <option value={0}>No linked request</option>
                      {requests.map((request) => (
                        <option key={request.id} value={request.id}>
                          {request.controlId} · {formatShortDate(request.dueDate)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Remediation owner">
                    <input className={inputClassName} value={findingDraft.remediationOwner} onChange={(event) => setFindingDraft((current) => ({ ...current, remediationOwner: event.target.value }))} />
                  </Field>
                  <Field label="Target date">
                    <input className={inputClassName} type="datetime-local" value={findingDraft.targetDate} onChange={(event) => setFindingDraft((current) => ({ ...current, targetDate: event.target.value }))} />
                  </Field>
                </div>
                <Field label="Details">
                  <textarea className={`${inputClassName} min-h-24`} value={findingDraft.details} onChange={(event) => setFindingDraft((current) => ({ ...current, details: event.target.value }))} />
                </Field>
                <div className="flex flex-wrap gap-3">
                  <button className={primaryButtonClassName} type="submit">
                    {findingMode === "create" ? "Create finding" : "Save finding"}
                  </button>
                  {findingMode !== "create" ? (
                    <button className={dangerButtonClassName} onClick={() => void handleFindingDelete(findingMode)} type="button">
                      <Trash2 size={16} />
                      Delete
                    </button>
                  ) : null}
                </div>
              </form>
            </Panel>

            <Panel title="Selected Control" description="Current linked evidence, findings, and event context.">
              {selectedControl ? (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-white/8 bg-white/[0.035] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-semibold text-white">{selectedControl.controlId}</h3>
                      <Badge tone={selectedControl.framework}>{selectedControl.framework}</Badge>
                      <Badge tone={selectedControl.status}>{formatLabel(selectedControl.status)}</Badge>
                      <Badge tone={healthTone(selectedControl.healthScore)}>{formatHealthBand(selectedControl.healthScore)}</Badge>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-300">{selectedControl.narrative}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <MiniStat label="Owner" value={selectedControl.owner} />
                      <MiniStat label="Frequency" value={formatLabel(selectedControl.frequency)} />
                      <MiniStat label="Updated" value={formatDateTime(selectedControl.updatedAt)} />
                      <MiniStat label="Open work" value={`${selectedControl.openRequestCount} requests · ${selectedControl.openFindingCount} findings`} />
                    </div>
                  </div>
                  <div className="grid gap-3">
                    {selectedControl.evidenceRequests.slice(0, 3).map((request) => (
                      <MiniCard
                        key={request.id}
                        title={`${request.controlId} evidence`}
                        badge={<Badge tone={request.status}>{formatLabel(request.status)}</Badge>}
                        meta={`Due ${formatShortDate(request.dueDate)} · ${request.assignee}`}
                        body={request.notes}
                      />
                    ))}
                    {selectedControl.findings.slice(0, 3).map((finding) => (
                      <MiniCard
                        key={finding.id}
                        title={finding.title}
                        badge={<Badge tone={finding.severity}>{finding.severity}</Badge>}
                        meta={`Target ${formatShortDate(finding.targetDate)} · ${finding.remediationOwner}`}
                        body={finding.details}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState message="Create or select a control to inspect its linked evidence, findings, and timeline." />
              )}
            </Panel>
          </div>
        </section>
      </div>
    </div>
  );
}

const inputClassName =
  "w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300/40";
const primaryButtonClassName =
  "inline-flex items-center justify-center gap-2 rounded-full bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200";
const dangerButtonClassName =
  "inline-flex items-center justify-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20";

function Chip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="rounded-[20px] border border-white/10 bg-white/[0.045] px-4 py-3 text-sm text-slate-100 shadow-[0_12px_40px_rgba(5,10,22,0.25)]">
      <div className="flex items-center gap-2">
        <span className="text-cyan-200">{icon}</span>
        <span>{label}</span>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.025))] p-5 shadow-[0_18px_60px_rgba(4,10,24,0.28)] sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
        </div>
        {actions}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs uppercase tracking-[0.24em] text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-white/8 bg-slate-950/55 p-3">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm text-slate-200">{value}</p>
    </div>
  );
}

function MiniCard({
  title,
  badge,
  meta,
  body,
}: {
  title: string;
  badge: ReactNode;
  meta: string;
  body: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/8 bg-white/[0.035] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-white">{title}</h3>
        {badge}
      </div>
      <p className="mt-2 text-xs uppercase tracking-[0.24em] text-slate-500">{meta}</p>
      <p className="mt-3 text-sm leading-6 text-slate-300">{body}</p>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return <div className="rounded-[24px] border border-dashed border-white/10 bg-slate-950/45 p-5 text-sm leading-6 text-slate-400">{message}</div>;
}
