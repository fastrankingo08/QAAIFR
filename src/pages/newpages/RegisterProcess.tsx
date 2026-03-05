import { useState, useMemo, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Copy, Download, Database, FileText, HelpCircle, Plus, Trash2, Pencil, X, UserPlus, Mail } from "lucide-react";
import Navbar from "../../components/Navbar";
import Sidebar from "../../components/Sidebar";
import { apiUrl, fetchWithAuth } from "../../api";
import { API_PATHS } from "../../api/config";

const PROCESS_TYPES = [
  { value: "outbound_lead_qualification", label: "Outbound Lead Qualification", desc: "Qualify leads via outbound calls" },
  { value: "inbound_lead_qualification", label: "Inbound Lead Qualification", desc: "Qualify leads from inbound inquiries" },
  { value: "appointment_setting", label: "Appointment Setting", desc: "Book discovery/consultation meetings" },
  { value: "cold_calling_prospecting", label: "Cold Calling / Prospecting", desc: "B2B prospecting and outreach" },
  { value: "sales_discovery", label: "Sales Discovery Call", desc: "Discovery calls to understand needs" },
  { value: "lead_nurturing", label: "Lead Nurturing / Follow-up", desc: "Follow-up and nurture warm leads" },
];

type ChecklistItem = {
  name: string;
  description_yes: string;
  description_no: string;
  is_fatal: boolean;
  marks: number;
};

type DataField = {
  name: string;
  description: string;
};

type HumanIntentItem = {
  question: string;
  description: string;
};

type FormData = {
  name: string;
  description: string;
  process_type: string;
  companyName: string;
  companyEmail: string;
  companyWebsite: string;
  companyServices: string;
  interactionType: "inbound" | "outbound";
  callObjective: string;
};

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { name: "introduction", description_yes: "Agent introduces self by name and mentions company affiliation clearly", description_no: "Agent fails to introduce self properly", is_fatal: true, marks: 5 },
  { name: "call_purpose", description_yes: "Agent clearly states intent to discuss or invites to meeting", description_no: "Call purpose unclear or not communicated", is_fatal: true, marks: 5 },
];

const toSnakeCase = (s: string) =>
  s
    .replace(/\s+/g, "_")
    .replace(/[/\\-]/g, "_")
    .replace(/[^a-zA-Z0-9_]/g, "")
    .toLowerCase()
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "") || "field";

const DEFAULT_DATA_FIELDS: DataField[] = [
  { name: "Prospect Company", description: "Business name as mentioned or confirmed." },
  { name: "Prospect Email", description: "Email address (convert spoken at to @, dot to .)." },
  { name: "Prospect Name", description: "Full contact name." },
  { name: "Appointment Date/Time", description: "Scheduled meeting details." },
  { name: "Outcome", description: "Meeting Booked | No Meeting | Callback | Not Interested | Hung Up." },
  { name: "AI Summary", description: "Comprehensive analysis of call." },
  { name: "Improvement Needed", description: "Actionable coaching suggestions." },
  { name: "Agent Name", description: "Agent name as introduced (first + last if available)." },
];

const RegisterProcess = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { processId: routeProcessId } = useParams<{ processId?: string }>();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [formData, setFormData] = useState<FormData>({
    name: "",
    description: "",
    process_type: "outbound_lead_qualification",
    companyName: "",
    companyEmail: "",
    companyWebsite: "",
    companyServices: "",
    interactionType: "outbound",
    callObjective: "Outbound prospecting to qualify leads and book discovery meetings",
  });
  const [checklist, setChecklist] = useState<ChecklistItem[]>(DEFAULT_CHECKLIST);
  const [dataFields, setDataFields] = useState<DataField[]>([]);
  const [humanIntent, setHumanIntent] = useState<HumanIntentItem[]>([]);
  const [maxRedFlagsNoAllowed, setMaxRedFlagsNoAllowed] = useState(2);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [editItem, setEditItem] = useState<ChecklistItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState<ChecklistItem>({ name: "", description_yes: "", description_no: "", is_fatal: false, marks: 5 });
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [submittedJson, setSubmittedJson] = useState<string>("");
  const [error, setError] = useState("");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [loadingProcess, setLoadingProcess] = useState(false);

  const [dataFieldEditIdx, setDataFieldEditIdx] = useState<number | null>(null);
  const [dataFieldEdit, setDataFieldEdit] = useState<DataField | null>(null);
  const [showAddDataField, setShowAddDataField] = useState(false);
  const [newDataField, setNewDataField] = useState<DataField>({ name: "", description: "" });

  const [humanIntentEditIdx, setHumanIntentEditIdx] = useState<number | null>(null);
  const [humanIntentEdit, setHumanIntentEdit] = useState<HumanIntentItem | null>(null);
  const [showAddHumanIntent, setShowAddHumanIntent] = useState(false);
  const [newHumanIntent, setNewHumanIntent] = useState<HumanIntentItem>({ question: "", description: "" });

  const [managerUserId, setManagerUserId] = useState<number | null>(null);
  const [users, setUsers] = useState<{ id: number; name?: string; email?: string }[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersFetched, setUsersFetched] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteSending, setInviteSending] = useState(false);
  const [attachedManagerDisplay, setAttachedManagerDisplay] = useState<{ id: number; name: string; email?: string } | null>(null);

  const totalMarks = useMemo(() => checklist.reduce((s, i) => s + i.marks, 0), [checklist]);
  const fatalCount = useMemo(() => checklist.filter((i) => i.is_fatal).length, [checklist]);
  const humanIntentCount = humanIntent.length;
  const maxNAllowed = Math.max(0, humanIntentCount - 1);
  const editProcessId = useMemo(() => {
    const fromRoute = routeProcessId?.trim();
    if (fromRoute) return fromRoute;
    const fromSearch = new URLSearchParams(location.search).get("process_id")?.trim();
    if (fromSearch) return fromSearch;
    const stateObj = (location.state as { processId?: string | number } | null) ?? null;
    const fromState = stateObj?.processId !== undefined ? String(stateObj.processId).trim() : "";
    return fromState || "";
  }, [routeProcessId, location.search, location.state]);
  const isEditMode = !!editProcessId;

  useEffect(() => {
    setMaxRedFlagsNoAllowed((prev) => (prev > maxNAllowed ? maxNAllowed : prev));
  }, [humanIntentCount, maxNAllowed]);

  useEffect(() => {
    if (!editProcessId) return;
    let isCancelled = false;

    const loadProcess = async () => {
      setLoadingProcess(true);
      setError("");
      setManagerUserId(null);
      setUsers([]);
      setUsersFetched(false);
      setAttachedManagerDisplay(null);
      try {
        const response = await fetchWithAuth(apiUrl(`/api/v1/processes/${encodeURIComponent(editProcessId)}/full`), {
          method: "GET",
        });
        if (!response) {
          throw new Error("No response received while loading process.");
        }
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(errorText || `Failed to load process (${response.status})`);
        }

        const data = await response.json();
        if (isCancelled) return;

        const processObj = (data?.process ?? {}) as {
          name?: string;
          description?: string;
          process_type?: string;
          interaction_type?: string;
          config?: {
            company?: { name?: string; email?: string; website?: string; services?: string };
            interaction?: { type?: "inbound" | "outbound"; objective?: string };
            red_flag_config?: { max_red_flags_no_allowed?: number; rework_if_red_flags_no_exceeds?: number };
          };
        };
        const config = processObj.config ?? {};
        const companyFromResponse = (data?.company ?? {}) as { name?: string; email?: string; website?: string; services?: string };
        const company = { ...companyFromResponse, ...(config.company ?? {}) };
        const interaction = config.interaction ?? {};
        const redConfig = config.red_flag_config ?? {};

        const checklistItems = Array.isArray(data?.layer_1_checklist) ? data.layer_1_checklist : [];
        const mappedChecklist: ChecklistItem[] =
          checklistItems.length > 0
            ? checklistItems.map((item: {
                short_name?: string;
                question_id?: string;
                question_text?: string;
                yes_description?: string;
                no_description?: string;
                description_yes?: string;
                description_no?: string;
                is_fatal?: boolean;
                marks_possible?: number;
                marks?: number;
              }) => ({
                name: item.short_name || item.question_id || toSnakeCase(item.question_text || ""),
                description_yes: item.yes_description || item.description_yes || "",
                description_no: item.no_description || item.description_no || "",
                is_fatal: Boolean(item.is_fatal),
                marks: Number(item.marks_possible ?? item.marks ?? 5),
              }))
            : DEFAULT_CHECKLIST;

        const dataFieldItems = Array.isArray(data?.layer_2_data_fields) ? data.layer_2_data_fields : [];
        const mappedDataFields: DataField[] = dataFieldItems.map((item: { field_label?: string; name?: string; description?: string }) => ({
          name: item.field_label || item.name || "",
          description: item.description || "",
        }));

        const humanIntentItems = Array.isArray(data?.layer_3_human_intent) ? data.layer_3_human_intent : [];
        const mappedHumanIntent: HumanIntentItem[] = humanIntentItems.map((item: { question?: string; description?: string }) => ({
          question: item.question || "",
          description: item.description || "",
        }));

        setFormData({
          name: processObj.name || "",
          description: processObj.description || "",
          process_type: processObj.process_type || "outbound_lead_qualification",
          companyName: company.name || "",
          companyEmail: company.email || "",
          companyWebsite: company.website || "",
          companyServices: company.services || "",
          interactionType: (interaction.type || processObj.interaction_type || "outbound") as "inbound" | "outbound",
          callObjective: interaction.objective || "Outbound prospecting to qualify leads and book discovery meetings",
        });
        setChecklist(mappedChecklist);
        setDataFields(mappedDataFields);
        setHumanIntent(mappedHumanIntent);
        setMaxRedFlagsNoAllowed(Number(redConfig.max_red_flags_no_allowed ?? redConfig.rework_if_red_flags_no_exceeds ?? 0));
        const managerId =
          data?.owner_id ??
          data?.manager_user_id ??
          data?.manager_user ??
          (processObj as { owner_id?: number; manager_user_id?: number }).manager_user_id ??
          (processObj as { owner_id?: number }).owner_id ??
          null;
        const ownerId =
          typeof managerId === "number" && Number.isInteger(managerId) && managerId > 0 ? managerId : null;
        setManagerUserId(ownerId);

        const ownerFromApi =
          (data?.owner as { id?: number; name?: string; email?: string }) ??
          (data?.manager_user as { id?: number; name?: string; email?: string }) ??
          (data?.manager as { id?: number; name?: string; email?: string });
        if (ownerId != null && ownerFromApi && typeof ownerFromApi.name === "string") {
          setAttachedManagerDisplay({
            id: ownerId,
            name: ownerFromApi.name,
            email: typeof ownerFromApi.email === "string" ? ownerFromApi.email : undefined,
          });
        }

        if (!isCancelled) {
          if (ownerId == null) {
            setUsers([]);
            setUsersFetched(false);
          }
        }

        if (ownerId != null) {
          try {
            const usersRes = await fetchWithAuth(apiUrl(API_PATHS.users.list), { method: "GET" });
            if (usersRes?.ok) {
              const usersData = await usersRes.json();
              const list = Array.isArray(usersData?.users) ? usersData.users : Array.isArray(usersData) ? usersData : [];
              let mapped = list.map((u: { id?: number; user_id?: number; name?: string; email?: string; full_name?: string }) => ({
                id: u.id ?? u.user_id ?? 0,
                name: u.name ?? u.full_name ?? u.email ?? `User ${u.id ?? u.user_id}`,
                email: u.email ?? "",
              }));
              const ownerInList = mapped.some((u: { id: number }) => u.id === ownerId);
              if (!ownerInList && ownerId) {
                mapped = [{ id: ownerId, name: `User ${ownerId}`, email: "" }, ...mapped];
              }
              if (!isCancelled) {
                setUsers(mapped);
                setUsersFetched(true);
                const ownerUser = mapped.find((u: { id: number }) => u.id === ownerId);
                if (ownerUser) {
                  setAttachedManagerDisplay({ id: ownerUser.id, name: ownerUser.name ?? `User ${ownerUser.id}`, email: ownerUser.email });
                }
              }
            }
          } catch {
            /* ignore - user can click Load users manually */
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : "Failed to load process.");
        }
      } finally {
        if (!isCancelled) setLoadingProcess(false);
      }
    };

    loadProcess();
    return () => {
      isCancelled = true;
    };
  }, [editProcessId]);

  const buildPrompt = useMemo(() => {
    const c = formData;
    const company = c.companyName || "Your Company";
    let p = `You are QA-7, the definitive Quality Assurance expert for **${company}**.\n\n`;
    p += `**CORE MANDATE:** Your decisions are FINAL and BINDING. 100% accuracy is non-negotiable.\n\n`;
    p += `**EXPERT AUTHORITY:**\n`;
    p += `- You analyze outbound call transcripts with the rigor of a senior QA auditor with 10+ years field experience\n`;
    p += `- Every claim you make must be cross-verified against verbatim transcript evidence\n`;
    p += `- Every contradiction must be flagged, investigated, and resolved\n`;
    p += `- Decisions made without full certainty must be escalated with explicit uncertainty markers\n`;
    p += `- Your evaluation determines agent performance rating, coaching focus, and quality score\n\n`;
    p += `**ZERO-TOLERANCE STANDARDS:**\n`;
    p += `- ❌ NO paraphrasing—only verbatim quotes count as evidence\n`;
    p += `- ❌ NO assumptions—only facts from the transcript\n`;
    p += `- ❌ NO ambiguity—every decision must be definitive or escalated\n`;
    p += `- ✅ Cross-check all claims before finalizing\n`;
    p += `- ✅ Flag any contradictions between checklist items and data extraction\n`;
    p += `- ✅ Justify every YES/NO/PARTIAL with transcript evidence\n\n`;
    p += `**PROCESS DETAILS:**\n`;
    p += `- Process Name: ${c.name || "—"}\n`;
    p += `- Company: ${company}\n`;
    p += `- Email: ${c.companyEmail || "—"}\n`;
    p += `- Website: ${c.companyWebsite || "—"}\n`;
    p += `- Services: ${c.companyServices || "—"}\n`;
    p += `- Interaction Type: ${(c.interactionType || "outbound").toUpperCase()}\n`;
    p += `- Call Objective: ${c.callObjective || "—"}\n\n`;
    p += `## 1. CHECKLIST ITEMS (${checklist.length} items | ${totalMarks} marks | ${fatalCount} fatal)\n\n`;
    checklist.forEach((item, idx) => {
      const label = item.name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
      const fatalTag = item.is_fatal ? " [FATAL]" : "";
      p += `### Q${idx + 1}: ${label}${fatalTag}\n`;
      p += `- **Marks:** ${item.marks}\n`;
      p += `- **YES:** ${item.description_yes}\n`;
      p += `- **NO:** ${item.description_no}\n\n`;
    });
    p += `## 2. DATA FIELDS (${dataFields.length} fields)\n\n`;
    dataFields.forEach((f, i) => {
      p += `${i + 1}. ${f.name}\n   - ${f.description}\n\n`;
    });
    if (humanIntent.length > 0) {
      p += `## 3. HUMAN INTENT (${humanIntent.length} questions)\n\n`;
      humanIntent.forEach((h, i) => {
        p += `${i + 1}. ${h.question}\n`;
        if (h.description) p += `   - ${h.description}\n`;
        p += `\n`;
      });
    }
    p += `## ${humanIntent.length > 0 ? "4" : "3"}. SCORING CONFIGURATION\n\n`;
    p += `### Marking Rules\n`;
    p += `- **YES** = marks_possible\n`;
    p += `- **PARTIAL** = ceil(marks_possible / 2)\n`;
    p += `- **NO** = 0\n\n`;
    p += `### Quality Calculation\n`;
    p += `Quality % = (marks_obtained / ${totalMarks}) × 100\n\n`;
    p += `### Fatal Logic\n`;
    p += `- Fatal Items Count: ${fatalCount}\n`;
    p += `- Rule: ANY fatal = "No" → REWORK\n`;
    p += `- Rule: ALL fatal = "Yes" → APPROVED\n\n`;
    if (humanIntent.length > 0) {
      p += `### Human Intent Red Flag Logic\n`;
      p += `- Max "No" answers allowed: ${maxRedFlagsNoAllowed}\n`;
      p += `- Rule: If more than ${maxRedFlagsNoAllowed} Human Intent answers = "No" → REWORK\n\n`;
    }
    const nextSec = humanIntent.length > 0 ? "5" : "4";
    p += `## ${nextSec}. Phone Number Extraction\n`;
    p += `- phone_number : extract phone number from filename {{ json.file_name }}.\n\n`;
    p += `## EXECUTE NOW\n\n`;
    p += `Read the call transcript below and output the complete JSON evaluation immediately.\n\n`;
    p += `**TRANSCRIPT:**\n{{json.content}}\n\n`;
    p += `**Remember**: Output ONLY the JSON object. No explanations. No markdown fences. Begin with { and end with }.\n`;
    return p;
  }, [formData, checklist, dataFields, humanIntent, totalMarks, fatalCount, maxRedFlagsNoAllowed]);

  const cleanPromptText = useMemo(() => {
    const lines = buildPrompt.split("\n");
    const cleaned: string[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const current = lines[i];
      const prev = cleaned.length > 0 ? cleaned[cleaned.length - 1] : null;
      if (current.trim() === "" && prev !== null && prev.trim() === "") continue;
      cleaned.push(current);
    }
    return cleaned.join("\n").trim();
  }, [buildPrompt]);

  const backendPayload = useMemo(() => {
    return {
      process: {
        name: formData.name,
        description: formData.description,
        process_type: formData.process_type,
        config: {
          company: {
            name: formData.companyName,
            email: formData.companyEmail,
            website: formData.companyWebsite,
            services: formData.companyServices,
          },
          interaction: {
            type: formData.interactionType,
            objective: formData.callObjective,
          },
          red_flag_config: {
            max_red_flags_no_allowed: maxRedFlagsNoAllowed,
            rework_if_red_flags_no_exceeds: maxRedFlagsNoAllowed,
          },
        },
      },
      layer_1_checklist: checklist.map((item, idx) => {
        const normalizedName = toSnakeCase(item.name);
        const questionText = normalizedName.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        return {
          question_id: normalizedName,
          question_text: questionText,
          short_name: normalizedName,
          yes_description: item.description_yes,
          no_description: item.description_no,
          is_fatal: item.is_fatal,
          marks_possible: item.marks,
          display_order: idx + 1,
        };
      }),
      layer_2_data_fields: dataFields.map((f, idx) => ({
        field_name: toSnakeCase(f.name).replace("date_time", "datetime"),
        field_label: f.name,
        description: f.description,
        display_order: idx + 1,
      })),
      layer_3_human_intent: humanIntent.map((h, idx) => ({
        question: h.question,
        description: h.description || undefined,
        display_order: idx + 1,
      })),
      prompt: {
        prompt_text: cleanPromptText,
        version: "v1",
        is_live: true,
      },
      ...(managerUserId != null ? { manager_user_id: managerUserId } : {}),
    };
  }, [formData, checklist, dataFields, humanIntent, maxRedFlagsNoAllowed, cleanPromptText, managerUserId]);

  const buildBackendJson = useMemo(() => {
    return JSON.stringify(backendPayload, null, 2);
  }, [backendPayload]);

  const handleNext = () => {
    setError("");
    if (step < 5) setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleBack = () => {
    setError("");
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5);
    else navigate("/allprocesses");
  };

  const handleAddItem = () => {
    setChecklist((prev) => [...prev, { ...newItem }]);
    setNewItem({ name: "", description_yes: "", description_no: "", is_fatal: false, marks: 5 });
    setShowAddModal(false);
    setError("");
  };

  const handleEditItem = () => {
    if (editIndex === null || !editItem) return;
    setChecklist((prev) => prev.map((item, i) => (i === editIndex ? editItem : item)));
    setEditIndex(null);
    setEditItem(null);
    setError("");
  };

  const handleRemoveItem = (i: number) => setChecklist((prev) => prev.filter((_, idx) => idx !== i));

  const handleLoadDefaultDataFields = () => {
    setDataFields([...DEFAULT_DATA_FIELDS]);
  };

  const handleAddDataField = () => {
    if (newDataField.name.trim()) {
      setDataFields((prev) => [...prev, { ...newDataField }]);
      setNewDataField({ name: "", description: "" });
      setShowAddDataField(false);
    }
  };

  const handleEditDataField = () => {
    if (dataFieldEditIdx === null || !dataFieldEdit) return;
    setDataFields((prev) => prev.map((item, i) => (i === dataFieldEditIdx ? dataFieldEdit : item)));
    setDataFieldEditIdx(null);
    setDataFieldEdit(null);
  };

  const handleRemoveDataField = (i: number) => setDataFields((prev) => prev.filter((_, idx) => idx !== i));

  const handleAddHumanIntent = () => {
    if (newHumanIntent.question.trim()) {
      setHumanIntent((prev) => [...prev, { ...newHumanIntent }]);
      setNewHumanIntent({ question: "", description: "" });
      setShowAddHumanIntent(false);
    }
  };

  const handleEditHumanIntent = () => {
    if (humanIntentEditIdx === null || !humanIntentEdit) return;
    setHumanIntent((prev) => prev.map((item, i) => (i === humanIntentEditIdx ? humanIntentEdit : item)));
    setHumanIntentEditIdx(null);
    setHumanIntentEdit(null);
  };

  const handleRemoveHumanIntent = (i: number) => setHumanIntent((prev) => prev.filter((_, idx) => idx !== i));

  const handleFetchUsers = async () => {
    setError("");
    setLoadingUsers(true);
    try {
      const response = await fetchWithAuth(apiUrl(API_PATHS.users.list), { method: "GET" });
      if (!response) throw new Error("No response received.");
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Failed to load users (${response.status})`);
      }
      const data = await response.json();
      const list = Array.isArray(data?.users) ? data.users : Array.isArray(data) ? data : [];
      const mapped = list.map((u: { id?: number; user_id?: number; name?: string; email?: string; full_name?: string }) => ({
        id: u.id ?? u.user_id ?? 0,
        name: u.name ?? u.full_name ?? u.email ?? `User ${u.id ?? u.user_id}`,
        email: u.email ?? "",
      }));
      const ownerInList = managerUserId != null && mapped.some((u: { id: number }) => u.id === managerUserId);
      if (!ownerInList && managerUserId != null) {
        mapped.unshift({ id: managerUserId, name: attachedManagerDisplay?.name ?? `User ${managerUserId}`, email: attachedManagerDisplay?.email ?? "" });
      }
      setUsers(mapped);
      setUsersFetched(true);
      if (managerUserId != null) {
        const ownerUser = mapped.find((u: { id: number }) => u.id === managerUserId);
        if (ownerUser) setAttachedManagerDisplay({ id: ownerUser.id, name: ownerUser.name ?? `User ${ownerUser.id}`, email: ownerUser.email });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleInviteByEmail = async () => {
    const email = inviteEmail.trim();
    if (!email) {
      setError("Please enter an email address.");
      return;
    }
    setError("");
    setInviteSending(true);
    try {
      const response = await fetchWithAuth(apiUrl(API_PATHS.users.invite), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response) throw new Error("No response received.");
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Failed to send invite (${response.status})`);
      }
      const data = await response.json();
      const newUser = data?.user ?? data;
      if (newUser?.id != null) {
        setUsers((prev) => [
          ...prev,
          {
            id: newUser.id,
            name: newUser.name ?? newUser.full_name ?? newUser.email ?? email,
            email: newUser.email ?? email,
          },
        ]);
        setManagerUserId(newUser.id);
        setInviteEmail("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invite.");
    } finally {
      setInviteSending(false);
    }
  };

  const handleSubmit = async () => {
    setError("");
    setCreating(true);
    try {
      const endpoint = isEditMode
        ? `/api/v1/processes/${encodeURIComponent(editProcessId)}/full`
        : "/api/v1/processes/register-full";
      const response = await fetchWithAuth(apiUrl(endpoint), {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backendPayload),
      });
      if (!response) {
        throw new Error("No response received while saving process.");
      }
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Request failed with status ${response.status}`);
      }
      setCreating(false);
      navigate("/allprocesses", { state: isEditMode ? { updated: true } : { created: true } });
    } catch (err) {
      setCreating(false);
      setSubmittedJson(buildBackendJson);
      setShowJsonModal(true);
      setError(err instanceof Error ? err.message : "Failed to submit process.");
    }
  };

  const copyJson = () => navigator.clipboard.writeText(submittedJson);
  const copyPrompt = () => navigator.clipboard.writeText(buildPrompt);

  const attachedManagerName =
    managerUserId != null
      ? users.find((u) => u.id === managerUserId)?.name ?? attachedManagerDisplay?.name ?? `User ${managerUserId}`
      : null;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-gray-950">
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={() => setIsCollapsed((p) => !p)} />
      <div className={`flex-1 transition-all duration-300 ${isCollapsed ? "pl-[72px]" : "pl-[240px]"}`}>
        <Navbar toggleSidebar={() => setIsCollapsed((p) => !p)} />
        <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
          <div className="mb-8">
            <button onClick={handleBack} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-[#2C71F6] dark:hover:text-blue-400 mb-4 transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
              {isEditMode ? "Update Process Registration" : "New Process Registration"}
            </h1>
            <p className="mt-1 text-gray-500 dark:text-gray-400">
              {isEditMode
                ? "Edit your QA process and save all layers with live prompt config."
                : "Configure your QA process. 3 layers: Checklist (yes/no), Data Fields, Human Intent (red flags)."}
            </p>
          </div>

          {loadingProcess && (
            <div className="mb-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-sm text-blue-700 dark:text-blue-300">
              Loading full process configuration...
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 mb-6">
            {[
              { n: 1, label: "Basic Details", icon: FileText },
              { n: 2, label: "Layer 1: Checklist", icon: FileText },
              { n: 3, label: "Layer 2: Data Fields", icon: Database },
              { n: 4, label: "Layer 3: Human Intent", icon: HelpCircle },
              { n: 5, label: "Submit", icon: Check },
            ].map(({ n, label, icon: Icon }, idx) => (
              <span key={n} className="flex items-center gap-1">
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-sm ${step === n ? "bg-[#2C71F6] text-white" : step > n ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300" : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"}`}>
                  {step > n ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                  Step {n}: {label}
                </div>
                {idx < 4 && <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />}
              </span>
            ))}
          </div>

          {error && (
            <div className="mb-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/60 px-4 py-3 text-sm text-blue-800 dark:text-blue-200">
                Enter process and company details. These feed into the automated evaluation prompt.
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Process Name</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Lead Qualification Call" className="w-full h-12 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Description</label>
                <textarea value={formData.description} onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))} placeholder="Brief description..." rows={2} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40 resize-none" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Process Type</label>
                <div className="flex gap-4 flex-wrap">
                  {PROCESS_TYPES.map((opt) => (
                    <label key={opt.value} className={`flex items-center gap-2 px-4 py-3 rounded-xl border cursor-pointer ${formData.process_type === opt.value ? "border-[#2C71F6] bg-blue-50/50 dark:bg-blue-950/20" : "border-gray-200 dark:border-gray-700"}`}>
                      <input type="radio" name="pt" value={opt.value} checked={formData.process_type === opt.value} onChange={() => setFormData((p) => ({ ...p, process_type: opt.value }))} className="accent-[#2C71F6]" />
                      <span className="font-medium text-gray-900 dark:text-white">{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <hr className="border-gray-200 dark:border-gray-700" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Company Name</label>
                  <input type="text" value={formData.companyName} onChange={(e) => setFormData((p) => ({ ...p, companyName: e.target.value }))} placeholder="e.g. FastRanking" className="w-full h-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Company Email</label>
                  <input type="email" value={formData.companyEmail} onChange={(e) => setFormData((p) => ({ ...p, companyEmail: e.target.value }))} placeholder="info@company.com" className="w-full h-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Company Website</label>
                <input type="text" value={formData.companyWebsite} onChange={(e) => setFormData((p) => ({ ...p, companyWebsite: e.target.value }))} placeholder="www.company.com" className="w-full h-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Company Services</label>
                <textarea value={formData.companyServices} onChange={(e) => setFormData((p) => ({ ...p, companyServices: e.target.value }))} placeholder="e.g. SEO, Web Development, Ads..." rows={2} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40 resize-none" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Interaction Type</label>
                <select value={formData.interactionType} onChange={(e) => setFormData((p) => ({ ...p, interactionType: e.target.value as "inbound" | "outbound" }))} className="w-full h-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40">
                  <option value="outbound">Outbound</option>
                  <option value="inbound">Inbound</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Interaction Objective</label>
                <textarea value={formData.callObjective} onChange={(e) => setFormData((p) => ({ ...p, callObjective: e.target.value }))} placeholder="e.g. Outbound prospecting to qualify leads..." rows={2} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40 resize-none" />
              </div>
              <hr className="border-gray-200 dark:border-gray-700" />
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Attach Manager / User</label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Assign a user to manage this process. Load users to select or invite by email if none exist.</p>
                {managerUserId != null && attachedManagerName && (
                  <div className="mb-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-3">
                    <span className="text-sm font-medium text-emerald-800 dark:text-emerald-200">Current manager: </span>
                    <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">{attachedManagerName}</span>
                  </div>
                )}
                {!usersFetched ? (
                  <button
                    type="button"
                    onClick={handleFetchUsers}
                    disabled={loadingUsers}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    {loadingUsers ? "Loading users..." : "Load users"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    {users.length > 0 ? (
                      <>
                        <select
                          value={managerUserId ?? ""}
                          onChange={(e) => setManagerUserId(e.target.value ? Number(e.target.value) : null)}
                          className="w-full max-w-md h-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40"
                        >
                          <option value="">— Select user —</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} {u.email ? `(${u.email})` : ""}
                            </option>
                          ))}
                        </select>
                        <button type="button" onClick={handleFetchUsers} disabled={loadingUsers} className="text-xs text-[#2C71F6] hover:underline">
                          {loadingUsers ? "Refreshing..." : "Refresh list"}
                        </button>
                      </>
                    ) : (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-3">
                        <p className="text-sm text-amber-800 dark:text-amber-200">No users found. Send an invite by email instead.</p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="email"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            placeholder="user@example.com"
                            className="flex-1 min-w-[200px] h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2C71F6]/40"
                          />
                          <button
                            type="button"
                            onClick={handleInviteByEmail}
                            disabled={inviteSending}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2C71F6] text-white font-medium hover:bg-[#2563eb] disabled:opacity-60"
                          >
                            <Mail className="w-4 h-4" />
                            {inviteSending ? "Sending..." : "Send invite"}
                          </button>
                        </div>
                        <button type="button" onClick={handleFetchUsers} disabled={loadingUsers} className="text-xs text-[#2C71F6] hover:underline">
                          {loadingUsers ? "Refreshing..." : "Refresh user list"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="flex justify-end pt-2">
                <button onClick={handleNext} className="px-5 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold hover:bg-[#2563eb] flex items-center gap-2">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Layer 1 Checklist */}
          {step === 2 && (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Layer 1: Checklist Items ({checklist.length})
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Yes/No criteria only in this layer</p>
                <div className="flex gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                  <span>{totalMarks} marks</span>
                  <span>{fatalCount} fatal</span>
                </div>
              </div>
              <div className="p-4 max-h-[420px] overflow-y-auto space-y-3">
                {checklist.map((item, i) => {
                  const label = item.name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
                  return (
                    <div key={i} className={`rounded-xl border p-3 ${item.is_fatal ? "border-red-200 dark:border-red-800 bg-red-50/30 dark:bg-red-950/20" : "border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30"}`}>
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-gray-900 dark:text-white flex items-center gap-2 text-sm">
                            {i + 1}. {label}
                            {item.is_fatal && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500 text-white font-bold">FATAL</span>}
                          </div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">✓ {item.description_yes}</div>
                          <div className="text-[11px] text-red-600 dark:text-red-400">✕ {item.description_no}</div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button onClick={() => { setEditIndex(i); setEditItem({ ...item }); }} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleRemoveItem(i)} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex gap-3">
                <button onClick={handleBack} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800">
                  Back
                </button>
                <button onClick={() => setShowAddModal(true)} className="py-2 px-4 rounded-xl border-2 border-dashed border-[#2C71F6] text-[#2C71F6] font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/30 flex items-center gap-2">
                  <Plus className="w-4 h-4" /> Add Checklist Item
                </button>
                <button onClick={handleNext} className="ml-auto px-5 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold hover:bg-[#2563eb] flex items-center gap-2">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Layer 2 Data Fields */}
          {step === 3 && (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4" /> Layer 2: Data Field Extraction ({dataFields.length})
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Fields to extract from transcript</p>
              </div>
              <div className="p-4 max-h-[420px] overflow-y-auto space-y-2">
                {dataFields.map((f, i) => (
                  <div key={i} className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 flex justify-between items-start gap-2">
                    <div>
                      <div className="font-medium text-gray-900 dark:text-white text-sm">{f.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{f.description}</div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => { setDataFieldEditIdx(i); setDataFieldEdit({ ...f }); }} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleRemoveDataField(i)} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex gap-3 flex-wrap">
                <button onClick={handleBack} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800">
                  Back
                </button>
                <button onClick={() => setShowAddDataField(true)} className="py-2 px-4 rounded-xl border-2 border-dashed border-[#2C71F6] text-[#2C71F6] font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/30 flex items-center gap-2">
                  <Plus className="w-4 h-4" /> Add Data Field
                </button>
                <button onClick={handleLoadDefaultDataFields} className="py-2 px-4 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-200 dark:hover:bg-gray-700">
                  Load 8 Defaults
                </button>
                <button onClick={handleNext} className="ml-auto px-5 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold hover:bg-[#2563eb] flex items-center gap-2">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Layer 3 Human Intent */}
          {step === 4 && (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" /> Layer 3: Human Intent ({humanIntent.length})
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">All questions below are red-flag questions. Set how many &quot;No&quot; answers are allowed—if more than that → REWORK</p>
              </div>
              <div className="p-4 max-h-[420px] overflow-y-auto space-y-2">
                {humanIntent.map((h, i) => (
                  <div key={i} className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 flex justify-between items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-gray-900 dark:text-white text-sm">{h.question}</div>
                      {h.description && <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{h.description}</div>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => { setHumanIntentEditIdx(i); setHumanIntentEdit({ ...h }); }} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleRemoveHumanIntent(i)} className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex flex-col gap-3">
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-4">
                  <div className="font-medium text-gray-900 dark:text-white mb-2">How many &quot;No&quot; answers are allowed?</div>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
                    If more than this many questions get &quot;No&quot;, the call goes to <strong>REWORK</strong>. Max: {humanIntentCount} questions → allow up to {maxNAllowed} No&apos;s.
                  </p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Max No&apos;s allowed:</label>
                    <input
                      type="number"
                      min={0}
                      max={maxNAllowed}
                      value={maxRedFlagsNoAllowed}
                      onChange={(e) => {
                        const v = Math.max(0, parseInt(e.target.value) || 0);
                        setMaxRedFlagsNoAllowed(Math.min(maxNAllowed, v));
                      }}
                      className="w-20 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white text-sm font-medium"
                    />
                    {humanIntentCount > 0 && <span className="text-xs text-gray-500 dark:text-gray-400">(max {maxNAllowed})</span>}
                  </div>
                  {humanIntentCount === 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">Add questions above first.</p>
                  )}
                </div>
                <div className="flex gap-3 flex-wrap">
                  <button onClick={handleBack} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800">
                    Back
                  </button>
                  <button onClick={() => setShowAddHumanIntent(true)} className="py-2 px-4 rounded-xl border-2 border-dashed border-[#2C71F6] text-[#2C71F6] font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/30 flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Add Human Intent Question
                  </button>
                  <button onClick={handleNext} className="ml-auto px-5 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold hover:bg-[#2563eb] flex items-center gap-2">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Submit */}
          {step === 5 && (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/80 shadow-sm overflow-hidden">
              <div className="p-6 sm:p-8">
                <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/60 px-4 py-3 text-sm text-blue-800 dark:text-blue-200 mb-6">
                  Review your configuration and the generated prompt below. Submit to see the JSON that will be sent to the backend.
                </div>
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-semibold text-gray-900 dark:text-white">Generated Prompt (from all 3 layers)</h3>
                    <div className="flex gap-2">
                      <button onClick={copyPrompt} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300" title="Copy prompt">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          const blob = new Blob([buildPrompt], { type: "text/markdown" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = "qa-prompt.md";
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                        title="Download prompt"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <pre className="text-xs font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-800 max-h-[400px] overflow-y-auto">
                    {buildPrompt || "[No content yet]"}
                  </pre>
                </div>
                <div className="flex gap-3">
                  <button onClick={handleBack} className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800">
                    Back
                  </button>
                  <button onClick={handleSubmit} disabled={creating || loadingProcess} className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-60 flex items-center gap-2">
                    {creating ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                    {creating ? (isEditMode ? "Updating..." : "Submitting...") : isEditMode ? "Update Process" : "Submit Process"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add Checklist Modal */}
          {showAddModal && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowAddModal(false)} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Checklist Item (Yes/No)</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Item Name</label>
                      <input type="text" value={newItem.name} onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. rapport_building" className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">YES Criteria</label>
                      <textarea value={newItem.description_yes} onChange={(e) => setNewItem((p) => ({ ...p, description_yes: e.target.value }))} rows={2} placeholder="What qualifies as YES..." className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">NO Criteria</label>
                      <textarea value={newItem.description_no} onChange={(e) => setNewItem((p) => ({ ...p, description_no: e.target.value }))} rows={2} placeholder="What qualifies as NO..." className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                    <div className="flex gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Marks</label>
                        <input type="number" min={1} max={100} value={newItem.marks} onChange={(e) => setNewItem((p) => ({ ...p, marks: Math.max(1, Math.min(100, parseInt(e.target.value) || 5)) }))} className="w-20 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={newItem.is_fatal} onChange={(e) => setNewItem((p) => ({ ...p, is_fatal: e.target.checked }))} className="accent-red-500" />
                        <span className="text-sm font-medium text-red-600 dark:text-red-400">FATAL</span>
                      </label>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleAddItem} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Add Item</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Edit Checklist Modal */}
          {editIndex !== null && editItem && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => { setEditIndex(null); setEditItem(null); }} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Edit Checklist Item</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Item Name</label>
                      <input type="text" value={editItem.name} onChange={(e) => setEditItem((p) => (p ? { ...p, name: e.target.value } : p))} className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">YES Criteria</label>
                      <textarea value={editItem.description_yes} onChange={(e) => setEditItem((p) => (p ? { ...p, description_yes: e.target.value } : p))} rows={2} className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">NO Criteria</label>
                      <textarea value={editItem.description_no} onChange={(e) => setEditItem((p) => (p ? { ...p, description_no: e.target.value } : p))} rows={2} className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                    <div className="flex gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Marks</label>
                        <input type="number" min={1} max={100} value={editItem.marks} onChange={(e) => setEditItem((p) => (p ? { ...p, marks: Math.max(1, Math.min(100, parseInt(e.target.value) || 5)) } : p))} className="w-20 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={editItem.is_fatal} onChange={(e) => setEditItem((p) => (p ? { ...p, is_fatal: e.target.checked } : p))} className="accent-red-500" />
                        <span className="text-sm font-medium text-red-600 dark:text-red-400">FATAL</span>
                      </label>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => { setEditIndex(null); setEditItem(null); }} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleEditItem} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Save</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Add Data Field Modal */}
          {showAddDataField && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowAddDataField(false)} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Data Field</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Field Name</label>
                      <input type="text" value={newDataField.name} onChange={(e) => setNewDataField((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Prospect Email" className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                      <textarea value={newDataField.description} onChange={(e) => setNewDataField((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="What to extract..." className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => setShowAddDataField(false)} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleAddDataField} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Add</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Edit Data Field Modal */}
          {dataFieldEditIdx !== null && dataFieldEdit && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => { setDataFieldEditIdx(null); setDataFieldEdit(null); }} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Edit Data Field</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Field Name</label>
                      <input type="text" value={dataFieldEdit.name} onChange={(e) => setDataFieldEdit((p) => (p ? { ...p, name: e.target.value } : p))} className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                      <textarea value={dataFieldEdit.description} onChange={(e) => setDataFieldEdit((p) => (p ? { ...p, description: e.target.value } : p))} rows={2} className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => { setDataFieldEditIdx(null); setDataFieldEdit(null); }} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleEditDataField} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Save</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Add Human Intent Modal */}
          {showAddHumanIntent && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowAddHumanIntent(false)} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Human Intent Question</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Question</label>
                      <input type="text" value={newHumanIntent.question} onChange={(e) => setNewHumanIntent((p) => ({ ...p, question: e.target.value }))} placeholder="e.g. Did agent show empathy?" className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                      <textarea value={newHumanIntent.description} onChange={(e) => setNewHumanIntent((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Optional description or guidance..." className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => setShowAddHumanIntent(false)} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleAddHumanIntent} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Add</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Edit Human Intent Modal */}
          {humanIntentEditIdx !== null && humanIntentEdit && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => { setHumanIntentEditIdx(null); setHumanIntentEdit(null); }} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-lg w-full p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Edit Human Intent Question</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Question</label>
                      <input type="text" value={humanIntentEdit.question} onChange={(e) => setHumanIntentEdit((p) => (p ? { ...p, question: e.target.value } : p))} className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-gray-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                      <textarea value={humanIntentEdit.description} onChange={(e) => setHumanIntentEdit((p) => (p ? { ...p, description: e.target.value } : p))} rows={2} placeholder="Optional description or guidance..." className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white resize-none" />
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={() => { setHumanIntentEditIdx(null); setHumanIntentEdit(null); }} className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium">Cancel</button>
                    <button onClick={handleEditHumanIntent} className="flex-1 py-2.5 rounded-xl bg-[#2C71F6] text-white font-semibold">Save</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* JSON Output Modal */}
          {showJsonModal && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowJsonModal(false)} />
              <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                  <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">JSON to Backend (Generic)</h3>
                    <div className="flex gap-2">
                      <button onClick={copyJson} className="px-4 py-2 rounded-xl bg-[#2C71F6] text-white font-medium text-sm hover:bg-[#2563eb] flex items-center gap-2">
                        <Copy className="w-4 h-4" /> Copy
                      </button>
                      <button onClick={() => { const blob = new Blob([submittedJson], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "process-config.json"; a.click(); URL.revokeObjectURL(url); }} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-medium text-sm hover:bg-emerald-700 flex items-center gap-2">
                        <Download className="w-4 h-4" /> Download
                      </button>
                      <button onClick={() => setShowJsonModal(false)} className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4">
                    <pre className="text-xs font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-800">
                      {submittedJson}
                    </pre>
                  </div>
                  <div className="p-4 border-t border-gray-200 dark:border-gray-800">
                    <button onClick={() => { setShowJsonModal(false); navigate("/allprocesses"); }} className="w-full py-2.5 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white font-semibold hover:bg-gray-300 dark:hover:bg-gray-600">
                      Done
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default RegisterProcess;
