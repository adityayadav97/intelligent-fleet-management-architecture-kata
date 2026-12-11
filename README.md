# Intelligent Fleet Management

A refrigerated truck loses its connection just as its cargo warms up. When coverage returns, the truck sends some readings twice. Should dispatch open one inspection case or two?

This interactive architecture kata follows a temperature reading from the vehicle to the fleet manager. Step through the incident, interrupt a dependency, and see which parts of the proposed Azure design keep working. The portfolio edition runs entirely in the browser with deterministic sample data.

**[Open the live demo](https://adityayadav97.github.io/intelligent-fleet-management-architecture-kata/) · [Explore the architecture](https://adityayadav97.github.io/intelligent-fleet-management-architecture-kata/#architecture) · [Run the browser checks](https://adityayadav97.github.io/intelligent-fleet-management-architecture-kata/?selftest=1)**

![Animated incident walkthrough showing how a buffered temperature reading becomes one inspection case](media/incident-preview.gif)

## Try the incident in one minute

1. Open **Incident** and use **Next event**. Watch the truck buffer readings when coverage drops.
2. Advance through reconnection. The replay ledger connects the incoming events to the same vehicle, rule and time window. Repeated delivery produces one alert case in this example.
3. Turn on the **notification failure** scenario. The case stays open while delivery waits for retry. A delayed notification and a lost case have different consequences for the operator.
4. Advance to the recommendation and choose **Approve inspection**. The manager owns that decision. Switch off the model to see the rules-based fallback.

## How the proposed architecture works

![Architecture of the vehicle telemetry path, business operations and data stores](media/architecture.svg)

| Component | Responsibility | Why the boundary matters |
| --- | --- | --- |
| Vehicle edge and Azure IoT Hub | The device sequences and buffers readings. IoT Hub authenticates devices and routes their messages. | A truck can temporarily lose coverage. The dashboard needs to distinguish a stale reading from a current observation. |
| Event Hubs and Stream Analytics | A partitioned stream carries telemetry. The processing job checks the payload and evaluates temperature rules. | Consumers can resume from a checkpoint. Device sequence numbers and event timestamps help identify late or repeated readings. |
| Alert service and Cosmos DB | The service owns the alert case and uses a vehicle, rule and window key to identify repeated attempts. | Replaying a reading must preserve the original business action. |
| Service Bus and SignalR | Service Bus carries work that needs retries. SignalR pushes updates to connected operators. | A disconnected dashboard can reload the current state. An undelivered work item needs durable retry or escalation. |
| Domain APIs and Azure SQL | Proposed .NET services on AKS handle operational writes, including vehicle and trip assignments. Service-owned SQL schemas hold transactional records. | Updating an assignment and refreshing a fleet map have different consistency needs. |
| Data Explorer and Data Lake Gen2 | Time-series queries support operations. Historical telemetry supports investigation and model development. | A slow analytical query should not delay the critical alert path. |

The runnable demo uses plain HTML, CSS and JavaScript. Azure services, the .NET backend, regional failover and model calls are design proposals illustrated locally. Cloud latency and recovery targets would need deployment and load testing.

## Check the scale calculation

The case starts at **25,000 vehicles**, with a **100,000+** planning horizon. **One million** is a stress scenario. In **Scale**, change the fleet size, payload, reporting intervals or peak factor to see their effect.

At the default cadence, each vehicle reports every 30 seconds for eight moving hours and every five minutes for sixteen parked hours:

```text
Per vehicle per day = (8 × 3,600 ÷ 30) + (16 × 3,600 ÷ 300) = 1,152 events
25,000 vehicles     = 28,800,000 events/day ≈ 333 events/second on average
4× assumed peak     ≈ 1,333 events/second
1 KiB per event     ≈ 29.49 GB/day of raw payload (decimal GB)
```

This sizes the payload before indexes, replication and protocol overhead. The assumptions are editable. A purchasing decision would also need measured peak traffic, retention, notification fan-out, operating effort and regional pricing.

## Other engineering decisions to explore

- **Resilience.** Advance the simulated regional outage from detection through containment, controlled database promotion and reconciliation. Compare the proposed telemetry and transactional recovery targets.
- **Security and AI.** Try the cross-depot query, then a request to control a vehicle. The demo shows where authorization and the human approval boundary apply.
- **Migration.** Follow one depot from shadow processing to read-side cutover. Each stage names its exit and rollback conditions. A single service owns writes for each migrated entity.
- **Evidence.** Search for a requirement or decision with `/`. The **Evidence** view explains the trade-offs and distinguishes modeled outcomes from proposed targets.

## Run locally

Download this repository and open the root **index.html** directly for the offline demo. To serve it locally or edit the source, run from the repository directory:

```sh
python3 inline.py
python3 -m http.server 8765 --bind 127.0.0.1
```

Open **http://127.0.0.1:8765/**. Add **?selftest=1** for browser assertion results. **Ctrl+C** stops the server. Press **?** inside the demo for presentation controls, **T** to change themes and **Shift+R** to reset.

## Files worth opening

- [Application source](codebase/app.js) contains the architecture model, incident states, scale arithmetic and browser assertions.
- [Source guide](codebase/README.md) explains the split-source and standalone versions.
- [Standalone generator](inline.py) embeds the local CSS and JavaScript into a portable HTML file.
- [Architecture presentation prompt](prompts/FINAL_MASTER_PROMPT_ARCHITECTURE_KATA_PPT.md) guides a team through technology choices, alternatives and validation.
- [Architecture demo prompt](prompts/FINAL_MASTER_PROMPT_ARCHITECTURE_KATA_WEBSITE.md) turns an approved design into an offline evidence explorer.

This portfolio edition grew out of a team architecture exercise. The practical lesson was simple: a reviewer should be able to point at a connection, name what travels over it and explain what the operator sees when it fails.
