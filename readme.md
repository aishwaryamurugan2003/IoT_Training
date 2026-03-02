# ⚡ Energy Monitor — IoT Stack Setup Guide

> **Stack:** Mosquitto MQTT → Node-RED → InfluxDB → Grafana  
> **All services run via Docker Compose on a single machine**

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Structure](#project-structure)
3. [Step 1 — Start the Stack](#step-1--start-the-stack)
4. [Step 2 — InfluxDB Setup](#step-2--influxdb-setup)
5. [Step 3 — Node-RED Setup](#step-3--node-red-setup)
6. [Step 4 — Verify Data Flow](#step-4--verify-data-flow)
7. [Step 5 — Grafana Setup](#step-5--grafana-setup)
8. [Service URLs](#service-urls)
9. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed
- [Docker Compose](https://docs.docker.com/compose/install/) installed
- Ports `1880`, `1883`, `3000`, `8086`, `9001` available on your machine

---

## Project Structure

```
.
├── docker-compose.yml
├── mosquitto/
│   └── config/
│       └── mosquitto.conf
├── setup/
│   ├── nodered/
│   │   ├── Dashboard.json        ← Node-RED dashboard flow
│   │   ├── GeneralFlow.json      ← Main MQTT → InfluxDB flow
│   │   └── SimulateData.json     ← Simulated test data flow
│   └── grafana/
│       └── flow.json             ← Grafana dashboard JSON to import
└── .env.influx                   ← API tokens (created in Step 2)
```

---

## Service URLs

| Service    | URL                        | Username  | Password        |
|------------|----------------------------|-----------|-----------------|
| Node-RED   | http://localhost:1880       | —         | —               |
| InfluxDB   | http://localhost:8086       | `admin`   | `adminpassword` |
| Grafana    | http://localhost:3000       | `admin`   | `adminpassword` |
| MQTT       | `localhost:1883`            | —         | —               |

---

## Step 1 — Start the Stack

```bash
# Clone or copy your project folder, then:
cd your-project-folder

# Start all services
docker compose up -d

# Verify all containers are running
docker compose ps
```

You should see 4 containers running: `mosquitto`, `influxdb`, `grafana`, `nodered`.

---

## Step 2 — InfluxDB Setup

### 2.1 — Open InfluxDB

Go to → **http://localhost:8086**  
Login: `admin` / `adminpassword`

---

### 2.2 — Create API Tokens

You need to create **2 separate tokens** — one for Node-RED (full access) and one for Grafana (read-only).

#### Token 1 — Node-RED (All Access)

1. Go to **Load Data → API Tokens**
2. Click **+ Generate API Token**
3. Select **All Access Token**
4. Name it `nodered-token`
5. Click **Generate** → **Copy** the token immediately

#### Token 2 — Grafana (Read Only)

1. Click **+ Generate API Token** again
2. Select **Custom API Token**
3. Name it `grafana-token`
4. Under **Buckets**, set `energy_data` → **Read**
5. Click **Generate** → **Copy** the token immediately

---

### 2.3 — Save Tokens to `.env.influx`

Create a file called `.env.influx` in your project root and paste both tokens:

```env
NODERED=<paste-your-nodered-token-here>
GRAFANA=<paste-your-grafana-token-here>
```

**Example:**
```env
NODERED=rYguvxwnBeQtUQnICZG7DMGJYXJHwVxijDl23jfQC4l_Ui3CaT2UgTyZvKEkKE2ewAMvaTmxo1w5_BFxlncJRA==
GRAFANA=xZ9kmnBeQtUQnICZG7DMGJYXJHwVxijDl23jfQC4l_Ui3CaT2UgTyZvKEkKE2ewAMvaTmxo1w5_BFxlncJRA==
```

> ⚠️ **Keep this file safe. Never commit it to Git.** Add `.env.influx` to your `.gitignore`.

---

**InfluxDB settings for reference:**

| Setting          | Value            |
|------------------|------------------|
| Organization     | `myorg`          |
| Bucket           | `energy_data`    |
| Measurement      | `energy_metrics` |
| URL              | `http://influxdb:8086` *(inside Docker)* |

---

## Step 3 — Node-RED Setup

### 3.1 — Open Node-RED

Go to → **http://localhost:1880**

---

### 3.2 — Install Required Nodes

1. Click the **☰ menu** (top right) → **Manage Palette**
2. Go to the **Install** tab
3. Search and install these two packages one by one:

| Package | Purpose |
|---|---|
| `node-red-contrib-influxdb` | Write data to InfluxDB |
| `@flowfuse/node-red-dashboard` | UI Dashboard panels |

4. Wait for both to install, then **restart Node-RED if prompted**

---

### 3.3 — Import the Flows

You need to import **3 flow files** from the `setup/nodered/` folder.

For each file:

1. Click **☰ menu → Import**
2. Click **Select a file to import**
3. Select the file from `setup/nodered/`
4. Choose **Import to new flow**
5. Click **Import**

Import all three files:
- `GeneralFlow.json` — Main pipeline: MQTT → parse → InfluxDB
- `Dashboard.json` — Node-RED live dashboard
- `SimulateData.json` — Test data simulator (use when no real device available)

---

### 3.4 — Configure the InfluxDB Node

1. Open the **GeneralFlow** tab
2. Double-click the **InfluxDB out** node
3. Click the **pencil icon ✏️** next to Server
4. Fill in:

| Field    | Value                         |
|----------|-------------------------------|
| Version  | `2.0`                         |
| URL      | `http://influxdb:8086`        |
| Token    | *(paste your NODERED token from `.env.influx`)* |

5. Click **Update → Done**
6. Back in the node properties, confirm:

| Field        | Value            |
|--------------|------------------|
| Organization | `myorg`          |
| Bucket       | `energy_data`    |
| Measurement  | `energy_metrics` |
| Time Precision | `Milliseconds (ms)` |

7. Click **Done → Deploy** (red button, top right)

---

### 3.5 — Configure Tags (Important!)

For device data to be filterable in Grafana, tags must be passed correctly.

In your **function node**, make sure the payload uses the **array format**:

```javascript
const p = msg.payload;

msg.payload = [
    {
        // Fields
        voltage:      Number(p.V),
        current:      Number(p.I),
        power:        Number(p.P),
        power_factor: Number(p.pf),
        kva:          Number(p.KVA),
        energy:       Number(p.Energy)
    },
    {
        // Tags — second element of the array
        device_id: String(p.dID)
    }
];

msg.timestamp = Number(p.timestamp) * 1000;

return msg;
```

> ⚠️ The `influxdb out` node reads tags from the **second element** of the payload array. If this is wrong, `device_id` won't appear in InfluxDB.

---

## Step 4 — Verify Data Flow

### 4.1 — Check if Real Data is Coming

1. In Node-RED, open the **Debug panel** (bug icon on right sidebar)
2. Look for messages arriving on the `/energy` MQTT topic
3. If you see data flowing — ✅ you're good

### 4.2 — No Data? Use the Simulator

1. Open the **SimulateData** flow tab
2. Find the **Inject node** — check if it's **enabled**
   - If it shows a grey toggle — click it to **enable**
   - It should start injecting test data every few seconds
3. Watch the Debug panel — you should see simulated energy readings

### 4.3 — Verify Data in InfluxDB

1. Go to **http://localhost:8086**
2. Click **Data Explorer** (chart icon on left)
3. Select bucket: `energy_data`
4. Under `_measurement` select `energy_metrics`
5. Under `_field` select `voltage` (or any field)
6. Click **Submit**

✅ If you see a graph — data is being saved correctly!

> **Expected fields:** `voltage`, `current`, `power`, `power_factor`, `kva`, `energy`  
> **Expected tag:** `device_id`

---

## Step 5 — Grafana Setup

### 5.1 — Open Grafana

Go to → **http://localhost:3000**  
Login: `admin` / `adminpassword`

---

### 5.2 — Add InfluxDB Data Source

1. Click **☰ menu → Connections → Add new connection**
2. Search for **InfluxDB** → Click it → Click **Add new data source**
3. Fill in the settings:

| Field           | Value                        |
|-----------------|------------------------------|
| Name            | `InfluxDB`                   |
| Query Language  | **Flux**                     |
| URL             | `http://influxdb:8086`       |
| Organization    | `myorg`                      |
| Token           | *(paste your GRAFANA token from `.env.influx`)* |
| Default Bucket  | `energy_data`                |

4. Scroll down → Click **Save & Test**

✅ You should see: **"datasource is working. 1 buckets found"**

---

### 5.3 — Import the Dashboard

1. Click **☰ menu → Dashboards**
2. Click **New → Import**
3. Click **Upload dashboard JSON file**
4. Select `setup/grafana/flow.json`
5. Under **InfluxDB**, select the data source you just created
6. Click **Import**

✅ Your **Energy Monitor Dashboard** will load with all panels!

---

### 5.4 — Dashboard Variables

At the top of the dashboard you'll see dropdown filters:

| Variable    | What to select             |
|-------------|----------------------------|
| Bucket      | `energy_data`              |
| Measurement | `energy_metrics`           |
| Device ID   | Select your device ID      |

If **Device ID** is empty, it means the `device_id` tag hasn't been saved yet — go back to [Step 3.5](#35--configure-tags-important) and fix the function node.

---

## Troubleshooting

### Node-RED can't connect to InfluxDB
- Make sure the URL is `http://influxdb:8086` (container name, not `localhost`)
- Both containers must be on the same Docker network `iot_net`

### No data in InfluxDB
- Check the Node-RED debug panel for errors
- Enable the **Simulate flow** to test without real hardware
- Verify the Inject node in SimulateData.json is **enabled**

### Grafana shows "no data"
- Confirm data exists in InfluxDB Data Explorer first
- Check that the **Measurement** variable matches exactly: `energy_metrics`
- Make sure the Grafana token has **read** access to `energy_data` bucket

### Containers not starting
```bash
# View logs for a specific service
docker compose logs nodered --tail=50
docker compose logs influxdb --tail=50
docker compose logs grafana --tail=50

# Restart a specific service
docker compose restart nodered
```

### Reset everything and start fresh
```bash
docker compose down -v   # WARNING: this deletes all data volumes
docker compose up -d
```

---

## Quick Reference

```bash
# Start stack
docker compose up -d

# Stop stack
docker compose down

# View all logs
docker compose logs -f

# Restart single service
docker compose restart nodered

# Check status
docker compose ps
```

---

*Built with Mosquitto · Node-RED · InfluxDB 2.7 · Grafana*