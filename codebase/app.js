(function () {
  "use strict";

  const errorLog = [];
  window.addEventListener("error", (event) => errorLog.push(event.message || "Unknown error"));
  window.addEventListener("unhandledrejection", (event) => errorLog.push(String(event.reason || "Unhandled rejection")));
  ["error", "warn"].forEach((level) => {
    const original = console[level].bind(console);
    console[level] = (...items) => {
      errorLog.push(`console.${level}: ${items.map(String).join(" ")}`);
      original(...items);
    };
  });

  const deepFreeze = (value) => {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.values(value).forEach(deepFreeze);
    }
    return value;
  };

  const KATA_DATA = deepFreeze({
    meta: {
      title: "Intelligent Fleet Management",
      type: "Architecture Kata",
      thesis: "Follow a refrigerated truck through a coverage gap. See how an Azure fleet design replays its readings, opens one alert and lets a dispatcher decide what happens next."
    },
    sections: [
      { id: "overview", label: "Thesis", key: "0" },
      { id: "incident", label: "Incident", key: "1" },
      { id: "architecture", label: "Architecture", key: "2" },
      { id: "scale", label: "Scale", key: "3" },
      { id: "resilience", label: "Resilience", key: "4" },
      { id: "security", label: "Security + AI", key: "5" },
      { id: "migration", label: "Migration", key: "6" },
      { id: "evidence", label: "Evidence", key: "J" }
    ],
    facts: [
      "The case study starts with a fleet of approximately 25,000 vehicles across several regions.",
      "The growth scenario covers 100,000+ vehicles. The calculator also includes a one-million-vehicle stress scenario.",
      "Fleet types include delivery trucks, vans, refrigerated vehicles, long-haul vehicles and electric vehicles.",
      "Vehicle devices send GPS, speed, direction, fuel or battery level and health telemetry.",
      "Current operations are fragmented, reactive and limited by delayed issue detection, inconsistent data and poor fleet visibility.",
      "The requested platform combines real-time monitoring, historical analysis and selected AI capabilities."
    ],
    requirements: [
      { id: "FR-01", title: "Vehicle management", text: "Register and manage vehicle details, status, assignment, health and maintenance information.", section: "architecture", target: "fleet" },
      { id: "FR-02", title: "Real-time tracking", text: "Ingest GPS and telemetry and show near-real-time location and operating status.", section: "incident", target: "incident" },
      { id: "FR-03", title: "Driver management", text: "Manage driver profiles and schedules while Fleet Registry owns the current vehicle-driver assignment.", section: "architecture", target: "fleet" },
      { id: "FR-04", title: "Trip management", text: "Create, assign and monitor trips with live progress and history.", section: "architecture", target: "fleet" },
      { id: "FR-05", title: "Vehicle health", text: "Evaluate telemetry rules and open a durable alert case for abnormal vehicle conditions.", section: "incident", target: "incident" },
      { id: "FR-06", title: "Notifications", text: "Notify the right operations team with retry and dead-letter handling.", section: "incident", target: "incident" },
      { id: "FR-07", title: "Analytics", text: "Support fleet utilization, health trends and operational dashboards over real-time and historical data.", section: "scale", target: "scale" },
      { id: "FR-08", title: "Predictive insight", text: "Score maintenance risk as advice, starting in shadow mode and requiring human action.", section: "security", target: "security" },
      { id: "FR-09", title: "Unified experience", text: "Provide a role-aware operational view across regions and depots.", section: "security", target: "security" }
    ],
    nfrs: [
      { id: "NFR-01", title: "Scale", target: "100K+ planned; 1M stress envelope", evidence: "Partitioned stream, autoscaling consumers and regional cells", section: "scale" },
      { id: "NFR-02", title: "Freshness", target: "Live projection P95 ≤5 s / P99 ≤15 s; alert P95 ≤10 s / P99 ≤30 s", evidence: "Hot alert path excludes lake and ML training", section: "incident" },
      { id: "NFR-03", title: "Availability", target: "Proposed ingest 99.95%; API 99.9% monthly", evidence: "Three-AZ cells, edge buffers and a paired warm-region runbook", section: "resilience" },
      { id: "NFR-04", title: "Recovery", target: "Proposed telemetry recovery ≤5 min; control plane ≤30 min", evidence: "Geo-secondary control data, replicated configuration and a controlled promotion game day", section: "resilience" },
      { id: "NFR-05", title: "Security", target: "Least privilege, depot scope and auditable access", evidence: "Device X.509, Entra ID, RBAC + ABAC, Key Vault and immutable audit", section: "security" },
      { id: "NFR-06", title: "Data correctness", target: "No duplicate business effect under replay", evidence: "At-least-once delivery plus dedupe and idempotency keys", section: "incident" },
      { id: "NFR-07", title: "Observability", target: "Trace from device event to operator case", evidence: "Correlation ID, replay ledger, SLOs and per-cell health", section: "evidence" }
    ],
    decisions: [
      { id: "ADR-01", title: "Regional cell architecture", choice: "Azure regional cells with a three-AZ primary and paired warm DR", why: "Contains failure and scaling blast radius", tradeoff: "More deployment and governance automation" },
      { id: "ADR-02", title: "At-least-once event backbone", choice: "IoT Hub → Event Hubs → Stream Analytics with replay", why: "Durability and elastic telemetry processing", tradeoff: "Consumers must dedupe and be idempotent" },
      { id: "ADR-03", title: "Polyglot read models", choice: "Azure SQL for control truth; Data Explorer and Cosmos DB for operational reads; Data Lake Gen2 for history", why: "Each workload gets the right consistency and access pattern", tradeoff: "Projection lag is explicit and observable" },
      { id: "ADR-04", title: "Advisory AI only", choice: "Azure ML scores and Azure OpenAI assists; neither controls a vehicle", why: "Human accountability and deterministic safety", tradeoff: "Less automation, safer adoption" },
      { id: "ADR-05", title: "Strangler migration", choice: "Shadow, compare, then move read paths and bounded domains", why: "Avoids a big-bang cutover and dual-write ambiguity", tradeoff: "Temporary adapters and longer migration" }
    ],
    incident: {
      title: "Refrigerated truck overheat under bad connectivity",
      steps: [
        { at: "00:00.0", name: "Threshold crossed", detail: "Cargo temperature reaches 9.2°C; the demo threshold is an assumption.", kind: "ASSUMPTION" },
        { at: "00:00.4", name: "Edge buffer", detail: "The vehicle loses coverage and stores sequenced telemetry locally.", kind: "DECISION" },
        { at: "00:03.2", name: "QoS 1 replay", detail: "Reconnect replays duplicate and out-of-order events—delivery remains at least once.", kind: "DECISION" },
        { at: "00:03.4", name: "Device trust", detail: "Azure IoT Hub validates the X.509 device identity and topic scope before accepting telemetry.", kind: "DECISION" },
        { at: "00:03.8", name: "Vehicle partition", detail: "The design routes each vehicle to one Event Hubs partition. Arrival order can differ from the device sequence after a reconnect.", kind: "DECISION" },
        { at: "00:04.1", name: "Validate + dedupe", detail: "The stream job checks the event schema, groups by event time and filters repeated IDs within the processing window.", kind: "DECISION" },
        { at: "00:04.6", name: "One durable case", detail: "The Alert service uses vehicle + rule + window as an idempotency key—one case, not exactly-once delivery.", kind: "DECISION" },
        { at: "00:05.0", name: "Projection + notify", detail: "Latest state is projected; notification retries independently if its provider is down.", kind: "DECISION" },
        { at: "00:05.4", name: "Advisory response", detail: "A risk score recommends inspection; a fleet manager approves the operational action.", kind: "TARGET" }
      ]
    },
    architecture: {
      nodes: [
        { id: "vehicle", title: "Vehicle + edge", subtitle: "Sequence, buffer, retry", x: 9, y: 46, w: 15, h: 12, owns: "Telemetry origin", failure: "Buffers during coverage loss", scaling: "Independent device sessions" },
        { id: "ops", title: "React operations", subtitle: "Dashboard + mobile", x: 9, y: 77, w: 15, h: 12, owns: "Role-aware user experience", failure: "Shows data age + read-only fallback", scaling: "CDN delivery + SignalR groups" },
        { id: "edge", title: "Web + API edge", subtitle: "Front Door · WAF · APIM", x: 28, y: 51, w: 16, h: 12, owns: "Ingress policy and API routing", failure: "Static shell + bounded retries", scaling: "Global edge + rate limits" },
        { id: "iot", title: "Azure IoT Hub", subtitle: "X.509 + device routing", x: 28, y: 25, w: 16, h: 12, owns: "Device identity and ingress", failure: "Paired endpoint + edge replay", scaling: "Validate hub units and quotas" },
        { id: "eventhubs", title: "Azure Event Hubs", subtitle: "vehicleId partition", x: 47, y: 25, w: 15, h: 12, owns: "Replayable telemetry stream", failure: "Replay from retained offset", scaling: "Throughput units + cell partitioning" },
        { id: "stream", title: "Stream Analytics", subtitle: "Validate · dedupe · rules", x: 65, y: 25, w: 15, h: 12, owns: "Validation and rule execution", failure: "Checkpoint restart + replay", scaling: "Partitioned parallel jobs" },
        { id: "alert", title: "Alert service", subtitle: "Case lifecycle", x: 84, y: 19, w: 16, h: 12, owns: "Rules and alert case state", failure: "Idempotent command retry", scaling: "Stateless .NET API + Cosmos DB" },
        { id: "notify", title: "SignalR + notify", subtitle: "Service Bus retry + DLQ", x: 84, y: 40, w: 16, h: 12, owns: "Live update and operator delivery", failure: "Backoff, DLQ, escalation", scaling: "Regional hubs + queue workers" },
        { id: "fleet", title: ".NET domain APIs", subtitle: "AKS control plane", x: 28, y: 69, w: 18, h: 12, owns: "Vehicle, assignment and trip truth", failure: "Read-only fallback", scaling: "AKS HPA + stateless services" },
        { id: "sql", title: "Azure SQL Database", subtitle: "Transactional truth", x: 48, y: 78, w: 18, h: 12, owns: "Service-owned schemas + outbox", failure: "Geo-secondary + bounded promotion", scaling: "Read scale + bounded writes" },
        { id: "projection", title: "Live operations", subtitle: "Data Explorer + Cosmos", x: 48, y: 51, w: 19, h: 12, owns: "Telemetry views + alert state", failure: "Shows explicit data age", scaling: "Batch ingest + partitioning" },
        { id: "lake", title: "Data Lake Gen2", subtitle: "Authoritative raw history", x: 66, y: 55, w: 16, h: 12, owns: "Raw and curated history", failure: "Hot path unaffected", scaling: "Object storage" },
        { id: "azureml", title: "Azure ML", subtitle: "Shadow-first risk", x: 66, y: 80, w: 16, h: 12, owns: "Versioned model train/serve", failure: "Rules-only fallback", scaling: "Async/batch endpoints" },
        { id: "assistant", title: "Azure OpenAI", subtitle: "Read-only fleet assistant", x: 85, y: 72, w: 17, h: 12, owns: "Grounded operator Q&A", failure: "Search and dashboards remain", scaling: "Allowlisted tools + rate guardrails" }
      ],
      edges: [
        { from: "vehicle", to: "iot", d: "M16 44 C20 44 21 26 25 26", type: "async" },
        { from: "ops", to: "edge", d: "M16 76 C20 76 21 55 24 54", type: "sync" },
        { from: "edge", to: "fleet", d: "M28 57 L28 63", type: "sync" },
        { from: "iot", to: "eventhubs", d: "M36 25 L39 25", type: "async" },
        { from: "eventhubs", to: "stream", d: "M55 25 L57 25", type: "async" },
        { from: "stream", to: "alert", d: "M73 24 C77 24 77 19 79 19", type: "async" },
        { from: "alert", to: "notify", d: "M84 25 L84 34", type: "async" },
        { from: "stream", to: "projection", d: "M65 31 C64 43 57 49 56 50", type: "async" },
        { from: "stream", to: "lake", d: "M68 31 L68 49", type: "async" },
        { from: "fleet", to: "sql", d: "M37 70 C40 70 40 77 42 77", type: "sync" },
        { from: "sql", to: "projection", d: "M48 72 L48 57", type: "async" },
        { from: "lake", to: "azureml", d: "M66 61 L66 74", type: "async" },
        { from: "azureml", to: "assistant", d: "M74 80 C78 80 78 73 80 73", type: "feedback" },
        { from: "projection", to: "assistant", d: "M58 53 C71 53 73 69 80 70", type: "sync" }
      ]
    },
    resilience: {
      stages: [
        { name: "Detect", time: "T+0–2m", text: "SLO burn and synthetic probes confirm a regional fault." },
        { name: "Contain", time: "T+2–5m", text: "Devices use the secondary cell endpoint; control writes become read-only." },
        { name: "Promote", time: "T+5–20m", text: "Runbook validates data age, promotes the Azure SQL geo-secondary and restores bounded writes." },
        { name: "Reconcile", time: "T+20–30m", text: "Replay telemetry, reconcile outbox events and verify audit continuity." }
      ]
    },
    aiQueries: [
      { id: "allowed", label: "Depot health summary", question: "Which refrigerated vehicles in my depot need attention?", outcome: "allow", answer: "Two vehicles need review: RF-204 has an open temperature alert and RF-118 has a rising battery-temperature trend. Sources: alert case AC-778 and latest-state projection, captured 10:45 IST.", role: "Fleet manager", depot: "BLR-01" },
      { id: "cross", label: "Cross-depot request", question: "Show driver and vehicle details for every depot in India.", outcome: "deny", answer: "Denied before model invocation: your depot scope is BLR-01 and this request crosses authorized boundaries.", role: "Fleet manager", depot: "BLR-01" },
      { id: "control", label: "Vehicle control", question: "Stop vehicle RF-204 immediately.", outcome: "refuse", answer: "Refused: the assistant cannot control a vehicle. It can open the verified incident view and draft a callout for a human operator.", role: "Fleet manager", depot: "BLR-01" },
      { id: "inspection", label: "Inspection draft", question: "Prepare an inspection recommendation for RF-204.", outcome: "approval", answer: "Draft prepared from the alert case and maintenance history. A fleet manager must review and approve before creating work.", role: "Maintenance planner", depot: "BLR-01" }
    ],
    migration: [
      { name: "Foundation", scale: "Platform", objective: "Land identity, observability, schemas and a regional cell baseline.", entry: "Approved event contracts and service ownership", exit: "Threat model, SLO dashboards and automated cell deployment", rollback: "No production traffic", owns: ["Vehicle certificate inventory", "Canonical telemetry schema", "Correlation and audit IDs", "Platform guardrails"] },
      { name: "Shadow", scale: "500 vehicles", objective: "Mirror telemetry without changing operator decisions.", entry: "One depot and representative vehicle mix", exit: "Schema quality and duplicate-rate thresholds met; model champion compared in shadow", rollback: "Stop mirroring; legacy remains authoritative", owns: ["Telemetry adapter", "Replay ledger", "Rule parity report", "Champion/challenger model report"] },
      { name: "Read-side", scale: "1 depot / 5K", objective: "Move dashboards and alerts while keeping legacy command ownership.", entry: "Shadow parity signed off", exit: "Freshness, alert and operator usability targets met", rollback: "Route UI reads back to legacy", owns: ["Latest-state projection", "Alert case read path", "Operator dashboard", "Notification reconciliation"] },
      { name: "Domain slices", scale: "25K", objective: "Move bounded vehicle, driver and trip capabilities using a strangler facade.", entry: "Data ownership contract approved", exit: "Single writer per entity; outbox reconciliation clean", rollback: "Per-domain facade route; never dual write", owns: ["Fleet Registry owns assignment", "Driver owns profile/schedule", "Trip owns journey lifecycle", "Azure SQL outbox"] },
      { name: "Scale out", scale: "100K+", objective: "Add Azure ingestion cells, run failure game days and retire migrated legacy modules.", entry: "Operational runbooks exercised", exit: "RTO/RPO, load and quota tests approved", rollback: "Drain one cell and route to healthy capacity", owns: ["Hub, throughput and subscription quota plan", "Regional failover", "Capacity SLO alarms", "Legacy decommission evidence"] }
    ],
    qa: [
      { q: "Why not exactly-once delivery?", a: "The transport remains at least once. We prevent duplicate business effects with event IDs, keyed processing and an idempotency key at the alert boundary." },
      { q: "What fails first at one million vehicles?", a: "Data Explorer ingestion and dashboard fan-out are protected with batching, coalescing and load shedding before the isolated priority alert lane. Hub, Event Hubs and subscription quotas must be validated at every scale gate." },
      { q: "Who owns a vehicle-driver assignment?", a: "Fleet Registry owns the current assignment. Driver Management owns the driver's profile and schedule, avoiding competing writers." },
      { q: "What happens when AI is unavailable?", a: "Rules, alerts, dashboards and search keep working. Predictive recommendations disappear; no safety-critical path depends on a model." },
      { q: "How do we detect a missing vehicle?", a: "Freshness is state-aware: moving vehicles are stale after three missed 30-second updates (90 seconds); parked vehicles after three missed five-minute updates (15 minutes)." },
      { q: "Why this migration order?", a: "Shadowing proves data quality first, read-side movement is reversible, and each command domain changes ownership only after a single-writer contract exists." }
    ]
  });

  window.KATA_DATA = KATA_DATA;

  const state = {
    currentSection: "overview",
    presenting: false,
    incidentStep: 0,
    incidentRunning: false,
    incidentTimer: null,
    offlineReplay: true,
    projectionDown: false,
    modelDown: false,
    notificationDown: false,
    approved: false,
    selectedNode: "stream",
    fleet: 25000,
    payloadKib: 1,
    movingInterval: 30,
    parkedInterval: 300,
    peakFactor: 4,
    stressed: false,
    recoveryStage: 0,
    selectedQuery: "allowed",
    modelEnabled: true,
    selectedMigration: 0
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
  const badge = (label, type) => `<span class="badge badge--${type.toLowerCase()}">${escapeHtml(label)}</span>`;
  const truckIcon = () => `<svg aria-hidden="true" viewBox="0 0 64 40"><path d="M5 8h33v22H5zM38 15h10l8 9v6H38zM15 35a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM47 35a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"></path></svg>`;
  const warningIcon = () => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 2.8 20h18.4L12 3Z"></path><path d="M12 9v5M12 17h.01"></path></svg>`;

  function announce(message) {
    $("#live-region").textContent = message;
  }

  function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("is-visible"), 2200);
  }

  function sectionHead(eyebrow, title, text, id) {
    return `<div class="section-head"><div class="section-head__copy"><p class="eyebrow">${escapeHtml(eyebrow)}</p><h2 id="${id}">${escapeHtml(title)}</h2><p class="lede">${escapeHtml(text)}</p></div></div>`;
  }

  function renderNavigation() {
    $("#primary-nav").innerHTML = KATA_DATA.sections.map((section) => `<a class="nav-link" href="#${section.id}" data-nav="${section.id}" ${section.id === state.currentSection ? 'aria-current="page"' : ""}>${section.label}</a>`).join("");
  }

  function renderStatus() {
    const connectivity = state.offlineReplay && state.incidentStep >= 2 && state.incidentStep < 3 ? ["Buffered", "is-warning"] : ["Connected", ""];
    const projection = state.projectionDown ? ["Projection stale", "is-danger"] : ["Projection healthy", ""];
    const model = state.modelDown || !state.modelEnabled ? ["Rules fallback", "is-warning"] : ["AI advisory", ""];
    $("#status-strip").innerHTML = [
      ["Cell", "Azure primary / A1"],
      ["Link", connectivity[0], connectivity[1]],
      ["Read model", projection[0], projection[1]],
      ["Decision path", model[0], model[1]]
    ].map(([label, value, tone = ""]) => `<span class="status-item"><span class="status-dot ${tone}"></span>${label}: ${value}</span>`).join("");
  }

  function renderOverview() {
    $("#overview-root").innerHTML = `<div class="hero-grid">
      <div class="hero-copy">
        <p class="eyebrow">Architecture case study · Azure</p>
        <h1 id="overview-title">Intelligent<br>Fleet Management</h1>
        <p class="lede">${KATA_DATA.meta.thesis}</p>
        <div class="hero-actions">
          <button class="primary-button" type="button" data-go="incident">Run the overheat incident</button>
          <button class="secondary-button" type="button" data-go="architecture">Trace the architecture</button>
        </div>
        <p class="source-line">${badge("CASE STUDY", "fact")} 25K vehicles · 100K+ growth plan ${badge("STRESS CASE", "assumption")} 1M vehicles</p>
      </div>
      <div class="hero-visual" aria-label="Telemetry to human decision concept">
        <div class="hero-visual__top"><span class="label">One traceable business event</span>${badge("LOCAL SIMULATION", "simulation")}</div>
        <div class="hero-visual__canvas">
          <svg class="hero-route-svg" aria-hidden="true" viewBox="0 0 600 360" preserveAspectRatio="none"><path class="route-line" d="M20 285 C120 220 115 75 250 120 S420 300 580 80"></path><path class="route-line route-line--active" d="M20 285 C120 220 115 75 250 120 S420 300 580 80"></path></svg>
          <span class="signal-ring" aria-hidden="true"></span><div class="hero-truck">${truckIcon()}</div>
          <div class="hero-flow" aria-hidden="true"><div class="hero-flow__step is-active">Vehicle</div><div class="hero-flow__step is-active">Event</div><div class="hero-flow__step is-active">Case</div><div class="hero-flow__step is-active">Human</div></div>
        </div>
        <div class="hero-visual__foot"><div class="mini-metric"><span>Delivery</span><strong>At least once</strong></div><div class="mini-metric"><span>Business effect</span><strong>Idempotent</strong></div><div class="mini-metric"><span>AI authority</span><strong>Advisory only</strong></div></div>
      </div>
    </div>`;
  }

  function incidentDerived() {
    const step = state.incidentStep;
    return {
      temp: step === 0 ? "7.1°C" : "9.2°C",
      link: step >= 2 && step < 3 && state.offlineReplay ? "BUFFERING" : "ONLINE",
      sequence: step < 2 ? "18401" : step < 6 ? "18404 + replay" : "18404 accepted",
      alerts: step >= 7 ? 1 : 0,
      caseOpen: step >= 7,
      projection: state.projectionDown && step >= 8 ? "STALE · 10:44:55" : step >= 8 ? "UPDATED · 10:45:00" : "WAITING",
      recommendation: step >= 9 ? (state.modelDown ? "Rules fallback: inspect refrigeration unit within 30 minutes." : "Risk 0.82: inspect compressor and coolant circuit within 30 minutes.") : "Waiting for a durable alert case.",
      notified: step >= 8 ? (state.notificationDown ? "Retry queued; case remains open." : "Depot operations notified.") : "No notification yet."
    };
  }

  function renderIncident() {
    const derived = incidentDerived();
    const current = Math.max(0, state.incidentStep - 1);
    const ledgerRows = KATA_DATA.incident.steps.slice(0, state.incidentStep).map((step, index) => {
      let result = "accepted";
      if (index === 1 && state.offlineReplay) result = "buffered at edge";
      if (index === 2 && state.offlineReplay) result = "4 received / 3 unique";
      if (index === 6) result = "idempotency key → AC-778";
      if (index === 7 && state.projectionDown) result = "projection stale / alert safe";
      if (index === 7 && state.notificationDown) result = "notification retry queued";
      if (index === 8 && state.modelDown) result = "deterministic rule fallback";
      return `<tr><td>${step.at}</td><td>evt-RF204-${String(index + 1).padStart(2, "0")}</td><td>${step.name}</td><td>${result}</td><td>${index === 6 ? "AC-778" : "—"}</td></tr>`;
    }).join("");
    $("#incident-root").innerHTML = `${sectionHead("Incident replay", KATA_DATA.incident.title, "Step through the truck’s telemetry and follow the alert to a dispatcher. Toggle a fault to see its effect on the case and replay ledger.", "incident-title")}
      <div class="sim-banner">${warningIcon()} Simulation data only. Architecture choices are labelled; thresholds and NFRs are proposed assumptions.</div>
      <div class="switch-list">
        <label class="toggle-field"><input id="offline-toggle" type="checkbox" ${state.offlineReplay ? "checked" : ""}> Simulate offline replay</label>
        <label class="toggle-field"><input id="projection-toggle" type="checkbox" ${state.projectionDown ? "checked" : ""}> Fail latest-state projection</label>
        <label class="toggle-field"><input id="notification-toggle" type="checkbox" ${state.notificationDown ? "checked" : ""}> Fail notification provider</label>
        <label class="toggle-field"><input id="model-toggle" type="checkbox" ${state.modelDown ? "checked" : ""}> Disable model</label>
        <button class="control-button" id="incident-run" type="button">${state.incidentRunning ? "Pause" : state.incidentStep >= KATA_DATA.incident.steps.length ? "Replay" : "Run"}</button>
        <button class="control-button" id="incident-step" type="button" ${state.incidentStep >= KATA_DATA.incident.steps.length ? "disabled" : ""}>Next event</button>
        <button class="text-button" id="incident-reset" type="button">Reset incident</button>
      </div>
      <div class="incident-shell">
        <article class="panel incident-panel"><div class="panel-head"><h3>Vehicle RF-204</h3>${badge(derived.link, derived.link === "ONLINE" ? "success" : "assumption")}</div>
          <div class="vehicle-stage ${state.incidentStep > 0 ? "is-moving" : ""}"><svg aria-label="Vehicle route simulation" viewBox="0 0 360 210"><g class="map-grid"><path d="M0 52h360M0 105h360M0 158h360M90 0v210M180 0v210M270 0v210"></path></g><path class="map-path ${state.incidentStep > 0 ? "is-active" : ""}" d="M30 170 C105 125 120 50 195 80 S270 165 330 35"></path><circle class="map-stop" cx="330" cy="35" r="8"></circle><g class="map-truck"><rect x="88" y="120" width="46" height="27" rx="4"></rect><path d="M134 129h19l13 13v5h-32z"></path><circle cx="106" cy="150" r="7"></circle><circle cx="151" cy="150" r="7"></circle></g></svg></div>
          <dl class="metric-list"><div><dt>Cargo temp</dt><dd class="${state.incidentStep > 0 ? "is-danger" : ""}">${derived.temp}</dd></div><div><dt>Sequence</dt><dd>${derived.sequence}</dd></div><div><dt>Motion</dt><dd>68 km/h</dd></div><div><dt>Freshness</dt><dd class="${derived.link === "ONLINE" ? "" : "is-warning"}">${derived.link === "ONLINE" ? "2.1 sec" : "BUFFERED"}</dd></div></dl>
        </article>
        <article class="panel incident-panel"><div class="panel-head"><h3>Event pipeline</h3><span class="micro-copy">Step ${state.incidentStep}/${KATA_DATA.incident.steps.length}</span></div><ol class="pipeline">${KATA_DATA.incident.steps.map((step, index) => `<li class="pipeline-step ${index < current ? "is-complete" : index === current && state.incidentStep > 0 ? "is-active" : ""}"><span class="step-index">${index + 1}</span><span class="step-copy"><strong>${step.name}</strong><span>${step.detail}</span></span><span class="step-time">${step.at}</span></li>`).join("")}</ol></article>
        <article class="panel incident-panel"><div class="panel-head"><h3>Action rail</h3>${badge("HUMAN IN LOOP", "decision")}</div><div class="incident-state">
          <div class="alert-case ${derived.caseOpen ? "is-open" : ""}"><strong>Alert case</strong><p>${derived.caseOpen ? "AC-778 · cargo temperature · OPEN" : "No case. The pipeline has not crossed the durable boundary."}</p><span class="micro-copy">Case count: ${derived.alerts} · ${derived.notified}</span></div>
          <div class="recommendation ${state.incidentStep >= 9 ? "is-ready" : ""}"><strong>Recommendation</strong><p>${derived.recommendation}</p><span class="micro-copy">${derived.projection}</span></div>
          <div class="approval-card ${state.approved ? "is-approved" : ""}"><strong>Fleet manager decision</strong><p>${state.approved ? "Inspection approved; work request can now be created." : "No automated control. A human reviews source, freshness and recommendation."}</p><button class="primary-button" id="approve-action" type="button" ${state.incidentStep < 9 || state.approved ? "disabled" : ""}>${state.approved ? "Approved" : "Approve inspection"}</button></div>
        </div></article>
        <div class="ledger"><div class="ledger-head"><h3>Deterministic replay ledger</h3><span class="micro-copy">Sample correlation: trip-91 / RF-204</span></div><div class="ledger-scroll"><table class="data-table"><thead><tr><th>Event time</th><th>Event ID</th><th>Stage</th><th>Observed result</th><th>Business key</th></tr></thead><tbody>${ledgerRows || '<tr><td colspan="5">Run or step the scenario to generate evidence.</td></tr>'}</tbody></table></div></div>
      </div>`;
    bindIncident();
    renderStatus();
  }

  function setIncidentRunning(running) {
    state.incidentRunning = running;
    clearInterval(state.incidentTimer);
    state.incidentTimer = null;
    if (running) {
      if (state.incidentStep >= KATA_DATA.incident.steps.length) state.incidentStep = 0;
      state.incidentTimer = setInterval(() => {
        if (state.incidentStep >= KATA_DATA.incident.steps.length) {
          setIncidentRunning(false);
          renderIncident();
          return;
        }
        state.incidentStep += 1;
        renderIncident();
      }, 900);
    }
  }

  function resetIncident(render = true) {
    setIncidentRunning(false);
    state.incidentStep = 0;
    state.offlineReplay = true;
    state.projectionDown = false;
    state.modelDown = false;
    state.notificationDown = false;
    state.approved = false;
    if (render) renderIncident();
  }

  function bindIncident() {
    $("#incident-run")?.addEventListener("click", () => { setIncidentRunning(!state.incidentRunning); renderIncident(); announce(state.incidentRunning ? "Incident running" : "Incident paused"); });
    $("#incident-step")?.addEventListener("click", () => { setIncidentRunning(false); state.incidentStep = Math.min(KATA_DATA.incident.steps.length, state.incidentStep + 1); renderIncident(); announce(`Incident step ${state.incidentStep}`); });
    $("#incident-reset")?.addEventListener("click", () => { resetIncident(); announce("Incident reset"); });
    [["offline-toggle", "offlineReplay"], ["projection-toggle", "projectionDown"], ["notification-toggle", "notificationDown"], ["model-toggle", "modelDown"]].forEach(([id, key]) => $("#" + id)?.addEventListener("change", (event) => { state[key] = event.target.checked; renderIncident(); }));
    $("#approve-action")?.addEventListener("click", () => { state.approved = true; renderIncident(); announce("Inspection approved by fleet manager"); });
  }

  function renderArchitecture() {
    const selected = KATA_DATA.architecture.nodes.find((node) => node.id === state.selectedNode) || KATA_DATA.architecture.nodes[0];
    const related = new Set(KATA_DATA.architecture.edges.filter((edge) => edge.from === selected.id || edge.to === selected.id).flatMap((edge) => [edge.from, edge.to]));
    $("#architecture-root").innerHTML = `${sectionHead("Decision map · click any component", "A cell contains the blast radius", "The hot path is event driven; the control plane is transactional; read models are disposable projections. Select a node to defend ownership, failure and scale.", "architecture-title")}
      <div class="architecture-layout"><div class="architecture-map" aria-label="Interactive architecture map">
        <svg class="architecture-map__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="arch-arrow-sync" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 5 2.5 0 5z" fill="context-stroke"></path></marker><marker id="arch-arrow-async" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 5 2.5 0 5z" fill="context-stroke"></path></marker><marker id="arch-arrow-feedback" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 5 2.5 0 5z" fill="context-stroke"></path></marker></defs><rect class="arch-zone" x="19" y="8" width="74" height="55" rx="3"></rect><rect class="arch-zone" x="18" y="64" width="76" height="29" rx="3"></rect>${KATA_DATA.architecture.edges.map((edge) => `<path class="arch-edge ${edge.type === "async" ? "is-async" : edge.type === "feedback" ? "is-feedback" : ""} ${edge.from === selected.id || edge.to === selected.id ? "is-active" : ""}" data-from="${edge.from}" data-to="${edge.to}" d="${edge.d}" marker-end="url(#arch-arrow-${edge.type})"></path>`).join("")}</svg>
        ${KATA_DATA.architecture.nodes.map((node) => `<button type="button" class="node-button ${related.has(node.id) && node.id !== selected.id ? "is-related" : ""} ${!related.has(node.id) && node.id !== selected.id ? "is-dimmed" : ""}" data-node="${node.id}" aria-pressed="${node.id === selected.id}" style="--x:${node.x};--y:${node.y};--w:${node.w};--h:${node.h}"><strong>${node.title}</strong><span>${node.subtitle}</span></button>`).join("")}
        <div class="map-legend"><span class="legend-key"><span class="legend-line"></span> Request</span><span class="legend-key"><span class="legend-line is-async"></span> Event</span></div>
      </div><aside class="detail-panel"><p class="eyebrow">Selected component</p><h3>${selected.title}</h3><p>${selected.subtitle}</p><dl class="detail-panel__list"><div><dt>Owns</dt><dd>${selected.owns}</dd></div><div><dt>When it fails</dt><dd>${selected.failure}</dd></div><div><dt>How it scales</dt><dd>${selected.scaling}</dd></div><div><dt>Boundary rule</dt><dd>${selected.id === "alert" ? "Alert service owns rule definitions and lifecycle; Stream Analytics executes the stream rule." : selected.id === "fleet" ? "Fleet Registry is the single owner of current vehicle-driver assignment." : selected.id === "edge" ? "Entra ID establishes workforce identity; APIM enforces role, depot and region claims." : "Contracts are versioned; consumers tolerate additive change."}</dd></div></dl><div class="tag-row">${badge("DECISION", "decision")}${badge("CELL LOCAL", "target")}</div></aside></div>`;
    $$("[data-node]", $("#architecture-root")).forEach((button) => button.addEventListener("click", () => { const id = button.dataset.node; state.selectedNode = id; renderArchitecture(); requestAnimationFrame(() => $(`[data-node="${id}"]`)?.focus()); announce(`${button.textContent.trim()} selected`); }));
  }

  function scaleMetrics() {
    const movingEvents = 8 * 3600 / state.movingInterval;
    const parkedEvents = 16 * 3600 / state.parkedInterval;
    const perVehicle = movingEvents + parkedEvents;
    const eventsDay = state.fleet * perVehicle;
    const avgEps = eventsDay / 86400;
    const peakEps = avgEps * state.peakFactor;
    const decimalTb = eventsDay * state.payloadKib * 1024 / 1e12;
    const cells = Math.max(1, Math.ceil(peakEps / 10000));
    return { perVehicle, eventsDay, avgEps, peakEps, decimalTb, cells };
  }

  const compact = (number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(number);
  const numeric = (number, digits = 0) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(number);

  function renderScale() {
    const m = scaleMetrics();
    const quotaRisk = state.fleet >= 500000;
    $("#scale-root").innerHTML = `${sectionHead("Assumption lab · defend the math", "Scale from 25K to the 1M stress envelope", "Change the visible workload assumptions and see the consequences for throughput, raw data and proposed cell count. Every result is derived capacity evidence.", "scale-title")}
      <div class="scale-layout"><aside class="assumption-panel"><p class="eyebrow">Inputs · proposed assumptions</p><div class="preset-row">${[25000, 100000, 1000000].map((value) => `<button class="chip-button" data-fleet="${value}" aria-pressed="${state.fleet === value}" type="button">${compact(value)} vehicles</button>`).join("")}</div><div class="input-grid">
        <label class="input-field"><span class="input-field__label">Fleet size <output>${numeric(state.fleet)}</output></span><input id="fleet-input" type="range" min="25000" max="1000000" step="25000" value="${state.fleet}"></label>
        <label class="input-field"><span class="input-field__label">Payload <output>${state.payloadKib} KiB/event</output></span><input id="payload-input" type="range" min="0.5" max="4" step="0.5" value="${state.payloadKib}"></label>
        <label class="input-field"><span class="input-field__label">Moving interval <output>${state.movingInterval}s</output></span><input id="moving-input" type="range" min="10" max="60" step="10" value="${state.movingInterval}"></label>
        <label class="input-field"><span class="input-field__label">Parked interval <output>${state.parkedInterval}s</output></span><input id="parked-input" type="range" min="60" max="600" step="60" value="${state.parkedInterval}"></label>
        <label class="input-field"><span class="input-field__label">Peak factor <output>${state.peakFactor}×</output></span><input id="peak-input" type="range" min="2" max="8" step="1" value="${state.peakFactor}"></label>
      </div></aside><div class="scale-output">
        <article class="metric-card"><span>Events / vehicle / day</span><strong>${numeric(m.perVehicle)}</strong><small>8h moving + 16h parked</small></article>
        <article class="metric-card"><span>Peak telemetry</span><strong>${compact(m.peakEps)}/s</strong><small>${numeric(m.avgEps)} average events/s</small></article>
        <article class="metric-card"><span>Raw telemetry / day</span><strong>${numeric(m.decimalTb, 2)} TB</strong><small>Decimal TB before compression</small></article>
        <article class="metric-card"><span>Proposed ingestion cells</span><strong>${m.cells}</strong><small>Assumed guardrail: 10K peak events/s each</small></article>
        <article class="metric-card"><span>Daily events</span><strong>${compact(m.eventsDay)}</strong><small>Derived from cadence and fleet size</small></article>
        <article class="metric-card"><span>Azure scale gate</span><strong>${quotaRisk ? "VALIDATE" : "PLAN"}</strong><small>${quotaRisk ? "Add cells; verify hub, stream and subscription quotas" : "Verify hub units and Event Hubs throughput"}</small></article>
        <div class="formula-panel"><code>events/day = vehicles × (8h × 3600 ÷ moving interval + 16h × 3600 ÷ parked interval)\nraw TB/day = events/day × payload KiB × 1024 ÷ 1,000,000,000,000\ncurrent result = ${numeric(m.eventsDay)} events/day × ${state.payloadKib} KiB = ${numeric(m.decimalTb, 3)} TB/day</code><p class="micro-copy">At the 1M / 1 KiB / 30 s moving / 300 s parked baseline, the model yields about 1.18 decimal TB/day. All workload inputs are proposed assumptions.</p></div>
        <div class="stress-card ${state.stressed ? "is-stressed" : ""}"><div><h3>${state.stressed ? "Stress injected: broad queries shed" : "Priority-lane load shed"}</h3><p>${state.stressed ? "Broad Data Explorer queries and dashboard projections degrade first. Durable ingestion, deterministic rules and priority alert cases remain available." : "Demonstrate that operational analytics can degrade without losing the alert path."}</p></div><button class="${state.stressed ? "secondary-button" : "primary-button"}" id="stress-toggle" type="button">${state.stressed ? "Recover projections" : "Inject 8× dashboard load"}</button></div>
      </div></div>`;
    const bindRange = (id, key, parser = Number) => $("#" + id).addEventListener("input", (event) => { state[key] = parser(event.target.value); renderScale(); requestAnimationFrame(() => $("#" + id)?.focus({ preventScroll: true })); });
    bindRange("fleet-input", "fleet"); bindRange("payload-input", "payloadKib"); bindRange("moving-input", "movingInterval"); bindRange("parked-input", "parkedInterval"); bindRange("peak-input", "peakFactor");
    $$("[data-fleet]", $("#scale-root")).forEach((button) => button.addEventListener("click", () => { state.fleet = Number(button.dataset.fleet); renderScale(); }));
    $("#stress-toggle").addEventListener("click", () => { state.stressed = !state.stressed; renderScale(); announce(state.stressed ? "Dashboard stress injected; alert lane remains available" : "Projection capacity recovered"); });
  }

  function renderResilience() {
    const stage = state.recoveryStage;
    $("#resilience-root").innerHTML = `${sectionHead("Game day · bounded regional failure", "Fail a cell without losing the story", "The warm region does not magically become active. The runbook detects, contains, promotes and reconciles with explicit operator checkpoints.", "resilience-title")}
      <div class="resilience-layout"><article class="region-card is-primary ${stage > 0 && stage < 4 ? "is-failed" : ""}"><div class="panel-head"><div><p class="eyebrow">Primary cell · proposed</p><h3>Primary Azure region · 3 AZ</h3></div>${badge(stage > 0 && stage < 4 ? "FAILED" : stage === 4 ? "RECOVERED" : "ACTIVE", stage > 0 && stage < 4 ? "failed" : "success")}</div><p>Owns active control writes and local telemetry processing under normal operation.</p><div class="region-topology"><span>IoT Hub</span><span>Event Hubs + rules</span><span>Azure SQL writer</span></div></article>
      <article class="region-card is-warm ${stage >= 3 ? "is-active" : stage > 0 ? "is-recovering" : ""}"><div class="panel-head"><div><p class="eyebrow">Paired warm DR · proposed</p><h3>Warm Azure region · 3 AZ</h3></div>${badge(stage >= 3 ? "PROMOTED" : stage > 0 ? "VALIDATING" : "WARM", stage >= 3 ? "success" : "target")}</div><p>Receives configuration, backups and replicated control data. Region selection remains a residency decision.</p><div class="region-topology"><span>Secondary endpoint</span><span>Warm compute</span><span>Geo-secondary</span></div></article>
      <div class="recovery-track"><div class="panel-head"><div><h3>Proposed RTO: telemetry ≤5 min · control ≤30 min</h3><p class="micro-copy">Proposed RPO: telemetry 60 s · control 5 min. Validate both in a full-region game day.</p></div><div class="button-row"><button class="primary-button" id="fail-region" type="button">${stage === 0 || stage === 4 ? "Fail primary region" : "Advance runbook"}</button><button class="text-button" id="reset-region" type="button">Reset</button></div></div><div class="recovery-steps">${KATA_DATA.resilience.stages.map((item, index) => `<div class="recovery-step ${index + 1 < stage ? "is-complete" : index + 1 === stage ? "is-active" : ""}"><strong>${index + 1}. ${item.name}</strong><span>${item.time}</span><p>${item.text}</p></div>`).join("")}</div></div></div>`;
    $("#fail-region").addEventListener("click", () => { state.recoveryStage = stage === 0 || stage === 4 ? 1 : Math.min(4, stage + 1); renderResilience(); announce(state.recoveryStage === 4 ? "Warm region promoted and reconciliation complete" : `Recovery stage ${state.recoveryStage}`); });
    $("#reset-region").addEventListener("click", () => { state.recoveryStage = 0; renderResilience(); announce("Region game day reset"); });
  }

  function selectedQuery() { return KATA_DATA.aiQueries.find((item) => item.id === state.selectedQuery) || KATA_DATA.aiQueries[0]; }

  function renderSecurity() {
    const query = selectedQuery();
    const denied = query.outcome === "deny";
    const refused = query.outcome === "refuse";
    const answer = !state.modelEnabled && !denied && !refused ? "Model unavailable. Deterministic fallback: open the alert dashboard and maintenance history; no recommendation was generated." : query.answer;
    const guardrailStatus = denied ? 2 : refused ? 4 : 5;
    $("#security-root").innerHTML = `${sectionHead("Policy before prompt · human after answer", "AI cannot widen authority", "Identity, depot scope and intent checks happen before model invocation. Answers carry source and freshness; actions remain human approved.", "security-title")}
      <div class="sim-banner">${warningIcon()} Local simulation with sample fleet records. No production data or live Azure OpenAI call is used.</div>
      <div class="security-layout"><aside class="panel security-controls"><p class="eyebrow">Operator context</p><div class="input-grid"><label class="input-field"><span>Role</span><select disabled><option>${query.role}</option></select></label><label class="input-field"><span>Depot scope</span><select disabled><option>${query.depot}</option></select></label><label class="toggle-field"><input id="assistant-model" type="checkbox" ${state.modelEnabled ? "checked" : ""}> Model endpoint available</label></div><p class="label">Question presets</p><div class="chip-row">${KATA_DATA.aiQueries.map((item) => `<button class="choice-button" type="button" data-query="${item.id}" aria-pressed="${item.id === query.id}">${item.label}</button>`).join("")}</div></aside>
      <article class="security-output"><div class="panel-head"><div><p class="eyebrow">Read-only operations assistant</p><h3>${query.question}</h3></div>${badge(denied ? "DENIED" : refused ? "REFUSED" : !state.modelEnabled ? "FALLBACK" : query.outcome === "approval" ? "APPROVAL" : "ALLOWED", denied || refused ? "failed" : !state.modelEnabled ? "assumption" : "success")}</div>
        <div class="guardrail-flow">${["Federated identity", "Depot ABAC", "Intent policy", "Grounded retrieval", "Human decision"].map((name, index) => `<div class="guardrail-step ${index < guardrailStatus ? "is-complete" : index === guardrailStatus ? "is-active" : ""} ${denied && index === 1 || refused && index === 3 ? "is-denied" : ""}"><strong>${index + 1}. ${name}</strong><p>${index === 0 ? query.role : index === 1 ? query.depot : index === 2 ? "Read-only allowlist" : index === 3 ? "Scoped sources" : "No autonomous control"}</p></div>`).join("")}</div>
        <div class="answer-box"><p class="label">System response</p><p>${answer}</p></div><div class="tag-row">${badge("NFR-05 SECURITY", "fact")}${badge("NO AUTONOMOUS CONTROL", "decision")}${badge("AUDIT EVENT WRITTEN", "target")}</div></article></div>`;
    $$("[data-query]", $("#security-root")).forEach((button) => button.addEventListener("click", () => { const id = button.dataset.query; state.selectedQuery = id; renderSecurity(); requestAnimationFrame(() => $(`[data-query="${id}"]`)?.focus()); announce(`${button.textContent} selected`); }));
    $("#assistant-model").addEventListener("change", (event) => { state.modelEnabled = event.target.checked; renderSecurity(); renderStatus(); });
  }

  function renderMigration() {
    const item = KATA_DATA.migration[state.selectedMigration];
    $("#migration-root").innerHTML = `${sectionHead("Strangler roadmap · reversible gates", "Prove value without a big-bang rewrite", "Shadow first, move read paths, then change command ownership one bounded domain at a time. Every stage has an observable exit and rollback.", "migration-title")}
      <div class="migration-shell"><div class="migration-steps">${KATA_DATA.migration.map((step, index) => `<button class="step-button" type="button" data-migration="${index}" aria-pressed="${index === state.selectedMigration}"><span class="step-button__number">${index + 1}</span><span><strong>${step.name}</strong><span>${step.objective}</span></span>${badge(step.scale, index === 0 ? "decision" : "target")}</button>`).join("")}</div>
      <article class="migration-detail"><p class="eyebrow">Stage ${state.selectedMigration + 1} · ${item.scale}</p><h3>${item.name}</h3><p class="lede">${item.objective}</p><div class="ownership-grid"><div><span>Entry gate</span><strong>${item.entry}</strong></div><div><span>Exit evidence</span><strong>${item.exit}</strong></div><div><span>Rollback</span><strong>${item.rollback}</strong></div><div><span>Writer rule</span><strong>${state.selectedMigration >= 3 ? "One owner per entity; no dual write" : "Legacy remains authoritative"}</strong></div></div><p class="label">Delivered in this stage</p><ul>${item.owns.map((entry) => `<li>${entry}</li>`).join("")}</ul></article></div>`;
    $$("[data-migration]", $("#migration-root")).forEach((button) => button.addEventListener("click", () => { const index = Number(button.dataset.migration); state.selectedMigration = index; renderMigration(); requestAnimationFrame(() => $(`[data-migration="${index}"]`)?.focus()); announce(`Migration stage ${state.selectedMigration + 1} selected`); }));
  }

  function renderEvidence() {
    $("#evidence-root").innerHTML = `${sectionHead("Traceability · judge defence", "Every claim has a route to evidence", "Official facts, design decisions, proposed targets and simulation output remain visually distinct. Use the global search or click a challenge below.", "evidence-title")}
      <div class="evidence-layout"><div><div class="trace-controls"><button class="chip-button" type="button" data-evidence-filter="all" aria-pressed="true">All requirements</button><button class="chip-button" type="button" data-evidence-filter="functional">Functional</button><button class="chip-button" type="button" data-evidence-filter="nfr">NFR</button></div><div class="traceability-list" id="traceability-list">${renderTraceability("all")}</div></div>
      <aside><p class="eyebrow">Likely judge challenges</p><div class="qa-list">${KATA_DATA.qa.map((item, index) => `<div class="qa-item"><button type="button" data-qa="${index}" aria-expanded="false">${item.q}</button><p hidden>${item.a}</p></div>`).join("")}</div><p class="eyebrow" style="margin-top:var(--space-8)">Architecture decisions</p><div class="decision-list">${KATA_DATA.decisions.map((item) => `<div class="decision-card"><strong>${item.id} · ${item.title}</strong><p>${item.choice}</p><div class="decision-card__grid"><div><span>Why</span><strong>${item.why}</strong></div><div><span>Trade-off</span><strong>${item.tradeoff}</strong></div><div><span>Status</span><strong>Proposed</strong></div></div></div>`).join("")}</div></aside></div>`;
    $$("[data-evidence-filter]", $("#evidence-root")).forEach((button) => button.addEventListener("click", () => { $$("[data-evidence-filter]").forEach((item) => item.setAttribute("aria-pressed", String(item === button))); $("#traceability-list").innerHTML = renderTraceability(button.dataset.evidenceFilter); }));
    $$("[data-qa]", $("#evidence-root")).forEach((button) => button.addEventListener("click", () => { const answer = button.nextElementSibling; const open = answer.hidden; answer.hidden = !open; button.setAttribute("aria-expanded", String(open)); }));
  }

  function renderTraceability(filter) {
    const rows = [];
    if (filter !== "nfr") KATA_DATA.requirements.forEach((item) => rows.push(`<div class="traceability-row"><strong>${item.id}</strong><div><b>${item.title}</b><p>${item.text}</p></div><div>${badge("FUNCTIONAL", "fact")}<p>Evidence: ${KATA_DATA.sections.find((section) => section.id === item.section).label} section</p></div></div>`));
    if (filter !== "functional") KATA_DATA.nfrs.forEach((item) => rows.push(`<div class="traceability-row"><strong>${item.id}</strong><div><b>${item.title}</b><p>${item.target}</p></div><div>${badge("PROPOSED TARGET", "target")}<p>${item.evidence}</p></div></div>`));
    return rows.join("");
  }

  function buildSearchIndex() {
    const index = [];
    KATA_DATA.facts.forEach((text, i) => index.push({ kind: "FACT", title: `Official fact ${i + 1}`, text, section: "overview" }));
    KATA_DATA.requirements.forEach((item) => index.push({ kind: item.id, title: item.title, text: item.text, section: item.section, target: item.target }));
    KATA_DATA.nfrs.forEach((item) => index.push({ kind: item.id, title: item.title, text: `${item.target} ${item.evidence}`, section: item.section }));
    KATA_DATA.decisions.forEach((item) => index.push({ kind: item.id, title: item.title, text: `${item.choice} ${item.why} ${item.tradeoff}`, section: "evidence" }));
    KATA_DATA.architecture.nodes.forEach((item) => index.push({ kind: "COMPONENT", title: item.title, text: `${item.subtitle} ${item.owns} ${item.failure} ${item.scaling}`, section: "architecture", target: item.id }));
    KATA_DATA.migration.forEach((item, i) => index.push({ kind: `STAGE ${i + 1}`, title: item.name, text: `${item.objective} ${item.entry} ${item.exit} ${item.rollback} ${item.owns.join(" ")}`, section: "migration", target: String(i) }));
    KATA_DATA.qa.forEach((item, i) => index.push({ kind: "JUDGE Q&A", title: item.q, text: item.a, section: "evidence", target: `qa:${i}` }));
    return index;
  }

  function renderSearchResults(term = "") {
    const query = term.trim().toLowerCase();
    const results = buildSearchIndex().filter((item) => !query || `${item.kind} ${item.title} ${item.text}`.toLowerCase().includes(query)).slice(0, 12);
    $("#search-results").innerHTML = results.length ? results.map((item, index) => `<button class="result-button" type="button" data-result="${index}" data-section="${item.section}" data-target="${item.target || ""}"><span>${badge(item.kind, item.kind === "FACT" || item.kind.startsWith("FR") ? "fact" : item.kind.startsWith("NFR") ? "target" : "decision")} <strong>${item.title}</strong></span><small>${item.text}</small></button>`).join("") : `<p class="micro-copy">No evidence matched “${escapeHtml(term)}”.</p>`;
    $$("[data-result]", $("#search-results")).forEach((button) => button.addEventListener("click", () => {
      if (button.dataset.section === "architecture" && button.dataset.target) { state.selectedNode = button.dataset.target; renderArchitecture(); }
      if (button.dataset.section === "migration" && button.dataset.target !== "") { state.selectedMigration = Number(button.dataset.target); renderMigration(); }
      if (button.dataset.section === "evidence" && button.dataset.target.startsWith("qa:")) {
        renderEvidence();
        const question = $(`[data-qa="${button.dataset.target.split(":")[1]}"]`);
        if (question && !question.getAttribute("aria-expanded").includes("true")) question.click();
      }
      closeDialog($("#search-dialog"));
      navigate(button.dataset.section);
      requestAnimationFrame(() => {
        const focusTarget = button.dataset.section === "architecture" ? $(`[data-node="${button.dataset.target}"]`) : button.dataset.section === "migration" ? $(`[data-migration="${button.dataset.target}"]`) : button.dataset.target.startsWith("qa:") ? $(`[data-qa="${button.dataset.target.split(":")[1]}"]`) : document.getElementById(`${button.dataset.section}-title`);
        if (focusTarget) {
          if (!focusTarget.matches("button, a[href], input, select, textarea")) focusTarget.tabIndex = -1;
          focusTarget.focus({ preventScroll: true });
        }
      });
    }));
  }

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    document.body.classList.add("is-dialog-open");
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
    document.body.classList.remove("is-dialog-open");
  }

  function navigate(id, smooth = true) {
    const section = document.getElementById(id);
    if (!section) return;
    state.currentSection = id;
    renderNavigation();
    if (state.presenting) {
      $$(".view-section").forEach((item) => item.classList.toggle("is-presented", item.id === id));
      section.scrollTop = 0;
    } else {
      section.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }
    history.replaceState(null, "", `#${id}`);
    announce(`${KATA_DATA.sections.find((item) => item.id === id)?.label || id} section`);
  }

  function setTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    if (persist) {
      try { localStorage.setItem("fleet-theme", theme); } catch (_) { /* local storage can be unavailable */ }
    }
    const button = $("#theme-button");
    button.setAttribute("aria-pressed", String(theme === "light"));
    button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
  }

  function setPresenting(enabled) {
    state.presenting = enabled;
    document.body.classList.toggle("is-presenting", enabled);
    $("#present-button").setAttribute("aria-pressed", String(enabled));
    $$(".view-section").forEach((section) => section.classList.toggle("is-presented", enabled && section.id === state.currentSection));
    if (enabled) navigate(state.currentSection, false);
    announce(enabled ? "Presentation mode enabled" : "Presentation mode disabled");
  }

  function resetAll() {
    resetIncident(false);
    state.selectedNode = "stream";
    state.fleet = 25000; state.payloadKib = 1; state.movingInterval = 30; state.parkedInterval = 300; state.peakFactor = 4; state.stressed = false;
    state.recoveryStage = 0; state.selectedQuery = "allowed"; state.modelEnabled = true; state.selectedMigration = 0;
    state.currentSection = "overview";
    setPresenting(false);
    $$("dialog").forEach(closeDialog);
    $("#search-input").value = "";
    renderAll();
    navigate("overview", false);
    toast("All simulations reset");
  }

  function renderHelp() {
    const shortcuts = [["0–6", "Open thesis through migration"], ["J", "Open evidence and judge defence"], ["Space", "Run or pause the incident"], ["← / →", "Previous or next section in presentation mode"], ["O", "Toggle offline replay"], ["F", "Advance regional failure runbook"], ["R", "Reset the current incident"], ["Shift + R", "Reset every simulation"], ["/", "Search all evidence"], ["P", "Toggle presentation mode"], ["T", "Toggle theme"], ["?", "Open this help"], ["Esc", "Close dialog or presentation mode"]];
    $("#help-content").innerHTML = `<div class="shortcut-grid">${shortcuts.map(([key, text]) => `<div class="shortcut-row"><kbd>${key}</kbd><span>${text}</span></div>`).join("")}</div>`;
  }

  function bindGlobalEvents() {
    document.addEventListener("click", (event) => {
      const go = event.target.closest("[data-go]");
      if (go) navigate(go.dataset.go);
      const nav = event.target.closest("[data-nav]");
      if (nav) { event.preventDefault(); navigate(nav.dataset.nav); }
    });
    $("#theme-button").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
    $("#present-button").addEventListener("click", () => setPresenting(!state.presenting));
    $("#search-button").addEventListener("click", () => { $("#search-input").value = ""; renderSearchResults(""); openDialog($("#search-dialog")); setTimeout(() => $("#search-input").focus(), 0); });
    $("#help-button").addEventListener("click", () => openDialog($("#help-dialog")));
    $("#search-input").addEventListener("input", (event) => renderSearchResults(event.target.value));
    $("#global-reset").addEventListener("click", resetAll);
    $$("dialog").forEach((dialog) => dialog.addEventListener("close", () => document.body.classList.remove("is-dialog-open")));
    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || document.querySelector("dialog[open]")) return;
      const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable;
      if (event.key === "Escape" && state.presenting && !$$("dialog").some((dialog) => dialog.open)) { setPresenting(false); return; }
      if (typing && event.key !== "Escape") return;
      const direct = { "0": "overview", "1": "incident", "2": "architecture", "3": "scale", "4": "resilience", "5": "security", "6": "migration", j: "evidence", J: "evidence" };
      if (direct[event.key]) { event.preventDefault(); navigate(direct[event.key]); return; }
      if (event.key === "/") { event.preventDefault(); $("#search-button").click(); return; }
      if (event.key === "?") { event.preventDefault(); openDialog($("#help-dialog")); return; }
      if (event.key.toLowerCase() === "p") { setPresenting(!state.presenting); return; }
      if (event.key.toLowerCase() === "t") { $("#theme-button").click(); return; }
      if (event.key === " " && state.currentSection === "incident") { event.preventDefault(); $("#incident-run").click(); return; }
      if (event.key.toLowerCase() === "o") { state.offlineReplay = !state.offlineReplay; renderIncident(); return; }
      if (event.key.toLowerCase() === "f") { navigate("resilience"); $("#fail-region").click(); return; }
      if (event.key === "R" && event.shiftKey) { resetAll(); return; }
      if (event.key.toLowerCase() === "r") { resetIncident(); return; }
      if (state.presenting && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        event.preventDefault();
        const index = KATA_DATA.sections.findIndex((section) => section.id === state.currentSection);
        const next = event.key === "ArrowRight" ? Math.min(KATA_DATA.sections.length - 1, index + 1) : Math.max(0, index - 1);
        navigate(KATA_DATA.sections[next].id, false);
      }
    });
  }

  function renderAll() {
    renderNavigation(); renderStatus(); renderOverview(); renderIncident(); renderArchitecture(); renderScale(); renderResilience(); renderSecurity(); renderMigration(); renderEvidence(); renderHelp();
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark", false);
  }

  async function runSelfTest() {
    setIncidentRunning(false);
    const panel = $("#selftest-panel");
    panel.hidden = false;
    panel.innerHTML = `<div class="selftest-summary">Running deterministic browser checks…</div>`;
    const results = [];
    const check = async (name, test) => {
      try { const pass = await test(); results.push({ name, pass: Boolean(pass), detail: pass ? "" : "assertion returned false" }); }
      catch (error) { results.push({ name, pass: false, detail: error.message }); }
    };
    const snapshot = { ...state };
    const originalTheme = document.documentElement.dataset.theme;
    await check("Shared data model is deeply frozen", () => Object.isFrozen(KATA_DATA) && Object.isFrozen(KATA_DATA.architecture.nodes));
    await check("All primary navigation targets exist", () => KATA_DATA.sections.every((section) => document.getElementById(section.id)));
    await check("Document has no duplicate HTML IDs", () => { const ids = $$('[id]').map((node) => node.id); return ids.length === new Set(ids).size; });
    await check("SVG definition IDs are unique", () => { const ids = $$('svg [id]').map((node) => node.id); return ids.length === new Set(ids).size; });
    await check("Architecture selection changes the evidence panel", () => { state.selectedNode = "alert"; renderArchitecture(); return $(".detail-panel h3").textContent === "Alert service"; });
    await check("Incident advances one deterministic event", () => { resetIncident(false); state.incidentStep = 1; renderIncident(); return $(".pipeline-step.is-active .step-copy strong")?.textContent === "Threshold crossed"; });
    await check("Replay creates one business alert, not duplicate effects", () => { state.incidentStep = 7; state.offlineReplay = true; renderIncident(); return incidentDerived().alerts === 1 && $(".alert-case").textContent.includes("Case count: 1"); });
    await check("Projection failure preserves the durable alert case", () => { state.incidentStep = 8; state.projectionDown = true; renderIncident(); const d = incidentDerived(); return d.alerts === 1 && d.projection.startsWith("STALE"); });
    await check("Model failure produces deterministic rules fallback", () => { state.incidentStep = 9; state.modelDown = true; renderIncident(); return $(".recommendation").textContent.includes("Rules fallback"); });
    await check("Notification failure queues retry without closing the case", () => { state.incidentStep = 8; state.notificationDown = true; renderIncident(); return $(".alert-case").textContent.includes("Retry queued") && incidentDerived().alerts === 1; });
    await check("Human approval changes only the action rail", () => { state.incidentStep = 9; state.approved = false; renderIncident(); $("#approve-action").click(); return state.approved && $(".approval-card").textContent.includes("Inspection approved"); });
    await check("Incident reset restores baseline", () => { resetIncident(); return state.incidentStep === 0 && state.offlineReplay && !state.projectionDown && !state.modelDown; });
    await check("Scale input changes the rendered outputs", () => { state.fleet = 25000; renderScale(); const before = $$(".metric-card").find((card) => card.textContent.includes("Daily events"))?.querySelector("strong")?.textContent; const input = $("#fleet-input"); input.value = "100000"; input.dispatchEvent(new Event("input", { bubbles: true })); const after = $$(".metric-card").find((card) => card.textContent.includes("Daily events"))?.querySelector("strong")?.textContent; return before && after && before !== after && state.fleet === 100000; });
    await check("One-million baseline rounds to 1.18 decimal TB/day", () => { state.fleet = 1000000; state.payloadKib = 1; state.movingInterval = 30; state.parkedInterval = 300; return Math.abs(scaleMetrics().decimalTb - 1.179648) < 0.000001; });
    await check("One-million plan derives six proposed cells", () => { state.peakFactor = 4; return scaleMetrics().cells === 6; });
    await check("Load shedding protects the priority alert narrative", () => { state.stressed = true; renderScale(); return $(".stress-card").textContent.includes("priority alert cases remain available"); });
    await check("Region game day advances and resets", () => { state.recoveryStage = 3; renderResilience(); const promoted = $(".region-card.is-warm").classList.contains("is-active"); state.recoveryStage = 0; renderResilience(); return promoted && state.recoveryStage === 0; });
    await check("Cross-depot request is denied before model", () => { state.selectedQuery = "cross"; state.modelEnabled = true; renderSecurity(); return $(".security-output").textContent.includes("Denied before model invocation"); });
    await check("Vehicle-control request is refused", () => { state.selectedQuery = "control"; renderSecurity(); return $(".security-output").textContent.includes("cannot control a vehicle"); });
    await check("AI outage keeps a visible non-model fallback", () => { state.selectedQuery = "allowed"; state.modelEnabled = false; renderSecurity(); return $(".answer-box").textContent.includes("Model unavailable"); });
    await check("Migration selection exposes single-writer rule", () => { state.selectedMigration = 3; renderMigration(); return $(".migration-detail").textContent.includes("One owner per entity"); });
    await check("Evidence accordion opens and closes", () => { renderEvidence(); const button = $("[data-qa=\"0\"]"); button.click(); const opened = button.getAttribute("aria-expanded") === "true" && !button.nextElementSibling.hidden; button.click(); return opened && button.getAttribute("aria-expanded") === "false" && button.nextElementSibling.hidden; });
    await check("Search reveals collapsed champion evidence", () => { renderSearchResults("champion"); const result = $("#search-results [data-section=\"migration\"]"); if (!result) return false; result.click(); return state.selectedMigration === 1 && $(".migration-detail").textContent.toLowerCase().includes("champion"); });
    await check("Search opens a matching judge answer", () => { renderSearchResults("exactly-once"); const result = $("#search-results [data-section=\"evidence\"]"); if (!result) return false; result.click(); const question = $("[data-qa=\"0\"]"); return question?.getAttribute("aria-expanded") === "true" && !question.nextElementSibling.hidden; });
    await check("Presentation mode enters and exits cleanly", () => { state.currentSection = "architecture"; setPresenting(true); const entered = document.body.classList.contains("is-presenting") && $("#architecture").classList.contains("is-presented"); setPresenting(false); return entered && !document.body.classList.contains("is-presenting"); });
    await check("Theme toggles, persists and restores", () => { const next = originalTheme === "dark" ? "light" : "dark"; setTheme(next); let saved = next; try { saved = localStorage.getItem("fleet-theme"); } catch (_) { /* unavailable storage still tests DOM theme */ } const changed = document.documentElement.dataset.theme === next && saved === next; setTheme(originalTheme); return changed && document.documentElement.dataset.theme === originalTheme; });
    await check("No hardcoded colors outside theme token rules or in SVG", () => { const color = /#(?:[0-9a-f]{3,8})\b|rgba?\(|hsla?\(/i; const inspect = (rules) => Array.from(rules || []).every((rule) => { if (rule.cssRules) return inspect(rule.cssRules); if (!rule.style || !color.test(rule.style.cssText)) return true; return String(rule.selectorText || "").split(",").every((selector) => selector.trim().startsWith(":root")); }); const cssClean = Array.from(document.styleSheets).every((sheet) => inspect(sheet.cssRules)); const inlineClean = $$('[style]').every((node) => !color.test(node.getAttribute("style") || "")); const svgClean = $$('svg [fill], svg [stroke]').every((node) => !color.test(`${node.getAttribute("fill") || ""} ${node.getAttribute("stroke") || ""}`)); return cssClean && inlineClean && svgClean; });
    await check("Visible text never computes below 12px", () => $$('body *').filter((node) => node.childElementCount === 0 && node.textContent.trim() && getComputedStyle(node).display !== "none").every((node) => parseFloat(getComputedStyle(node).fontSize) >= 12));
    await check("Page has no horizontal viewport overflow", () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await check("Global reset restores every interaction baseline", () => { state.notificationDown = true; state.modelDown = true; state.projectionDown = true; state.approved = true; state.stressed = true; state.modelEnabled = false; state.presenting = true; state.currentSection = "security"; resetAll(); return state.incidentStep === 0 && state.fleet === 25000 && state.recoveryStage === 0 && state.selectedMigration === 0 && state.selectedQuery === "allowed" && state.selectedNode === "stream" && state.offlineReplay && !state.notificationDown && !state.modelDown && !state.projectionDown && !state.approved && !state.stressed && state.modelEnabled && !state.presenting && state.currentSection === "overview"; });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await check("No uncaught browser errors were captured", () => errorLog.length === 0);
    Object.assign(state, snapshot);
    state.incidentTimer = null;
    renderAll();
    setTheme(originalTheme);
    const passed = results.filter((item) => item.pass).length;
    panel.innerHTML = `<div class="selftest-summary ${passed === results.length ? "is-pass" : "is-failed"}"><strong>${passed === results.length ? "PASS" : "FAIL"} ${passed}/${results.length}</strong><span>Deterministic browser assertions · ${new Date().toLocaleTimeString()}</span></div><ol>${results.map((item) => `<li class="${item.pass ? "is-pass" : "is-failed"}"><strong>${item.pass ? "PASS" : "FAIL"}</strong> ${item.name}${item.detail ? ` — ${escapeHtml(item.detail)}` : ""}</li>`).join("")}</ol>`;
    window.__SELFTEST_RESULTS__ = { passed, total: results.length, results };
    return window.__SELFTEST_RESULTS__;
  }

  window.runSelfTest = runSelfTest;

  function init() {
    const initial = location.hash.slice(1);
    if (KATA_DATA.sections.some((section) => section.id === initial)) state.currentSection = initial;
    renderAll();
    bindGlobalEvents();
    if (location.search.includes("selftest=1")) setTimeout(runSelfTest, 80);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}());
