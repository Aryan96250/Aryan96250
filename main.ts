import "@angular/compiler";
import { Component, ChangeDetectorRef, inject } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { DateTime } from "luxon";
import Chart from "chart.js/auto";
import { io, Socket } from "socket.io-client";
const host = "https://hiring-dev.internal.kloudspot.com";
type Site = { siteId: string; name: string; timezone: string };
@Component({
  selector: "app-root",
  template: ` @if (!site) {
      <section>
        <form
          (submit)="$event.preventDefault(); login(email.value, password.value)"
        >
          <strong>◉ &nbsp; Crowd Solutions</strong>
          <h1>Welcome to the Crowd Management System</h1>
          <label
            >Email or login ID<input
              #email
              required
              autocomplete="username"
              placeholder="Enter your email"
          /></label>
          <label
            >Password
            <div class="pass">
              <input
                #password
                required
                autocomplete="current-password"
                [type]="show ? 'text' : 'password'"
                placeholder="Enter your password"
              /><button type="button" (click)="show = !show">
                {{ show ? "Hide" : "Show" }}
              </button>
            </div></label
          >
          <p role="alert">{{ error }}</p>
          <button class="primary" [disabled]="busy">
            {{ busy ? "Signing in…" : "Sign in →" }}
          </button>
        </form>
      </section>
    } @else {
      <aside>
        <strong>◉ kloudspot</strong>
        <button [class.active]="!entries" (click)="navigate(false)">
          ⌂　 Overview
        </button>
        <button [class.active]="entries" (click)="navigate(true)">
          ▤　 Crowd Entries
        </button>
        <button class="logout" (click)="logout()">⏻　 Logout</button>
      </aside>
      <main>
        <header>
          <strong>Crowd Solutions</strong
          ><select
            aria-label="Venue"
            (change)="choose($any($event.target).selectedIndex)"
          >
            @for (s of sites; track s.siteId) {
              <option>{{ s.name }}</option>
            }
          </select>
          <small [class.online]="online"
            >● {{ online ? "Connected" : "Offline" }}</small
          >
          <button (click)="panel = !panel">Alerts ({{ alerts.length }})</button>
          @if (panel) {
            <article class="panel">
              <b>Recent activity</b>
              @for (a of alerts; track $index) {
                <p>{{ a }}</p>
              } @empty {
                <p>No recent alerts</p>
              }
            </article>
          }
        </header>
        <div class="body">
          <div class="toolbar">
            <h2>{{ entries ? "Crowd Entries" : "Overview" }}</h2>
            <input
              type="date"
              aria-label="Report date"
              [max]="today"
              [value]="date"
              (change)="changeDate($any($event.target).value)"
            />
            <button (click)="load()" [disabled]="busy">↻ Refresh</button>
          </div>
          <small
            >{{ site.timezone }} · {{ date === today ? "Today" : date }}</small
          >
          @if (busy) {
            <p role="status">
              {{
                entries
                  ? "Loading visits…"
                  : "Loading venue data… " + (4 - pending.size) + "/4"
              }}
              @if (slow) {
                The server is taking longer than usual.
                <button (click)="stop()">Stop waiting</button>
              }
            </p>
          }
          @if (error) {
            <p role="alert">{{ error }}</p>
          }
          @if (!entries) {
            <h3>Occupancy</h3>
            @if (zone && online && date === today) {
              <p aria-live="polite">Live · {{ zone }}</p>
            }
            <div class="stats">
              @for (
                label of [
                  live != null ? "Live Occupancy" : "Latest hourly average",
                  date === today ? "Today’s Footfall" : "Footfall",
                  "Avg Dwell Time",
                ];
                track $index;
                let i = $index
              ) {
                <article>
                  <b>{{ label }}</b>
                  <h1>{{ format(i) }}</h1>
                  <small>{{ compare(i) }}</small>
                </article>
              }
            </div>
            <article>
              <b>Overall Occupancy</b>
              <div class="plot">
                <canvas id="occ" aria-label="Hourly occupancy"></canvas>
              </div>
            </article>
            <h3>Demographics</h3>
            <div class="charts">
              <article>
                <b>Visitor distribution</b>
                <div class="plot">
                  @if (pending.has("demographics")) {
                    <p>Loading demographics…</p>
                  } @else if (!total) {
                    <p>No demographic counts available</p>
                  }
                  <canvas
                    id="pie"
                    [hidden]="!total"
                    aria-label="Gender breakdown"
                  ></canvas>
                </div>
              </article>
              <article>
                <b>Demographics Analysis</b>
                <div class="plot">
                  <canvas id="trend" aria-label="Hourly demographics"></canvas>
                </div>
              </article>
            </div>
          } @else {
            <article class="table">
              <table>
                <thead>
                  <tr>
                    @for (
                      h of [
                        "Visitor",
                        "Gender",
                        "Zone",
                        "Entry",
                        "Exit",
                        "Dwell",
                      ];
                      track h
                    ) {
                      <th>{{ h }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (r of rows; track $index) {
                    <tr>
                      <td>{{ r.personName || r.personId }}</td>
                      <td>{{ r.gender || "—" }}</td>
                      <td>{{ r.zoneName }}</td>
                      <td>{{ r.entryLocal || time(r.entryUtc) }}</td>
                      <td>
                        {{
                          r.exitLocal ||
                            (r.exitUtc ? time(r.exitUtc) : "Inside")
                        }}
                      </td>
                      <td>
                        {{
                          r.dwellMinutes == null ? "—" : r.dwellMinutes + " min"
                        }}
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6">
                        {{
                          busy
                            ? "Loading…"
                            : error
                              ? "Data unavailable"
                              : "No visits on this date"
                        }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              <footer>
                {{ count }} visits
                <button [disabled]="busy || page <= 1" (click)="load(page - 1)">
                  Previous
                </button>
                {{ page }} / {{ pages }}
                <button
                  [disabled]="busy || page >= pages"
                  (click)="load(page + 1)"
                >
                  Next
                </button>
              </footer>
            </article>
          }
        </div>
      </main>
    }`,
})
class Dashboard {
  cd = inject(ChangeDetectorRef);
  zone = "";
  site?: Site;
  sites: Site[] = [];
  socket?: Socket;
  token = "";
  busy = false;
  error = "";
  show = false;
  entries = false;
  online = false;
  panel = false;
  alerts: string[] = [];
  date = "";
  today = "";
  page = 1;
  pages = 1;
  count = 0;
  rows: any[] = [];
  seq = 0;
  requests = new AbortController();
  pending = new Set<string>();
  comparing = new Set<number>();
  slow = false;
  stop() {
    this.requests.abort();
  }

  live: number | null = null;
  values: number[] = [];
  previous: number[] = [];
  charts: Chart[] = [];
  total = 0;
  async api(path: string, data?: object) {
    const res = await fetch(host + "/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(this.token ? { Authorization: "Bearer " + this.token } : {}),
      },
      body: JSON.stringify(data),
      signal: path.startsWith("analytics/")
        ? this.requests.signal
        : AbortSignal.timeout(45000),
    });
    if (!res.ok) {
      if (res.status === 401 && this.site) this.logout();
      throw Error(
        res.status === 401
          ? "Please sign in again. Check your credentials."
          : "Request failed (" + res.status + "). Please retry.",
      );
    }
    return res.json();
  }
  async login(email: string, password: string) {
    if (this.busy) return;
    this.error = "";
    this.busy = true;
    try {
      this.token = (
        await this.api("auth/login", { email: email.trim(), password })
      ).token;
      if (!this.token) throw Error("Sign-in failed");
      this.sites = await this.api("sites");
      if (!this.sites.length) throw Error("No venues assigned");
      this.choose(0);
      this.connect();
    } catch (e) {
      this.token = "";
      this.busy = false;
      this.error = String(e);
      this.cd.markForCheck();
    }
  }
  connect() {
    const s = (this.socket = io(host, {
      transports: ["websocket"],
      auth: { token: this.token },
    }));
    s.on("connect", () => {
      this.online = true;
      this.cd.markForCheck();
    });
    s.on("disconnect", () => {
      this.online = false;
      this.cd.markForCheck();
    });
    s.on("alert", (a) => {
      if (a.siteId !== this.site?.siteId) return;
      this.alerts = [
        [a.action || a.type, a.zoneName || a.zoneId, a.severity]
          .filter(Boolean)
          .join(" · "),
        ...this.alerts,
      ].slice(0, 12);
      this.cd.markForCheck();
    });
    s.on("live_occupancy", (a) => {
      const n = a.occupancy ?? a.count ?? a.liveOccupancy;
      if (
        a.siteId === this.site?.siteId &&
        Number.isFinite(n) &&
        (a.zoneId || a.floorId)
      ) {
        this.zone =
          (a.zoneName || a.floorName || a.zoneId || a.floorId) +
          " · " +
          n +
          " present";
        this.cd.markForCheck();
      }
      if (
        a.siteId === this.site?.siteId &&
        this.date === this.today &&
        Number.isFinite(n) &&
        !a.zoneId &&
        !a.floorId
      ) {
        this.live = n;
        this.cd.markForCheck();
      }
    });
  }
  logout() {
    this.seq++;
    this.socket?.disconnect();
    this.site = undefined;
    this.token = "";
    this.sites = [];
    this.rows = [];
    this.panel = this.show = this.online = this.busy = this.entries = false;
    this.error = "";
    this.clear();
    this.cd.markForCheck();
  }
  clear() {
    this.requests.abort();
    this.requests = new AbortController();
    this.pending.clear();
    this.comparing.clear();
    this.slow = false;

    this.charts.forEach((c) => c.destroy());
    this.charts = [];
    this.values = [];
    this.previous = [];
    this.total = 0;
    this.live = null;
  }
  choose(i: number) {
    this.zone = "";
    this.site = this.sites[i];
    this.alerts = [];
    this.today = this.date = DateTime.now()
      .setZone(this.site.timezone)
      .toISODate()!;
    this.load();
  }
  changeDate(d: string) {
    if (d && d <= this.today) {
      this.date = d;
      this.load();
    }
  }
  navigate(entries: boolean) {
    this.entries = entries;
    this.load();
  }
  time(n: number) {
    return DateTime.fromMillis(n, { zone: this.site!.timezone }).toFormat(
      "HH:mm",
    );
  }
  async load(page = 1) {
    const id = ++this.seq;
    this.clear();
    this.rows = [];
    this.count = 0;
    this.pages = 1;
    this.page = page;
    this.error = "";
    this.busy = true;
    const keys = ["occupancy", "footfall", "dwell", "demographics"];
    if (!this.entries) this.pending = new Set(keys);
    const timer = setTimeout(() => {
      if (this.seq === id) {
        this.slow = true;
        this.cd.markForCheck();
      }
    }, 5000);
    this.cd.detectChanges();
    const { siteId, timezone } = this.site!;
    const start = DateTime.fromISO(this.date, { zone: timezone });
    const end = DateTime.min(
      start.endOf("day"),
      DateTime.now().setZone(timezone),
    );
    const query = (key: string, days = 0, extra = {}) =>
      this.api("analytics/" + key, {
        siteId,
        fromUtc: start.minus({ days }).toMillis(),
        toUtc: end.minus({ days }).toMillis(),
        ...extra,
      });
    try {
      if (this.entries) {
        const r = await query("entry-exit", 0, {
          pageNumber: page,
          pageSize: 10,
        });
        if (id !== this.seq) return;
        this.rows = r.records;
        this.count = r.totalRecords;
        this.pages = Math.max(1, r.totalPages);
      } else {
        const metric = (r: any, i: number) =>
          i === 0
            ? r.buckets.at(-1)?.avg
            : i === 1
              ? r.footfall
              : r.avgDwellMinutes;
        // Paint each panel as soon as its own response is ready.
        await Promise.all(
          keys.map(async (key, i) => {
            try {
              const data = await query(key);
              if (id !== this.seq) return;
              if (i === 3) this.demographics(data.buckets);
              else {
                this.values[i] = metric(data, i);
                if (i === 0)
                  this.plot("occ", data.buckets, ["avg"], ["Occupancy"]);
              }
            } catch (e) {
              if (id !== this.seq) return;
              if (this.requests.signal.aborted) {
                this.error = "Loading stopped. Select Refresh to try again.";
              } else {
                const reason =
                  e instanceof Error && e.message.startsWith("Request failed")
                    ? e.message
                    : "No usable response. Please retry.";
                this.error += key + " — " + reason + " ";
              }
            } finally {
              if (id === this.seq) {
                this.pending.delete(key);
                this.cd.markForCheck();
              }
            }
          }),
        );
        if (id !== this.seq || this.requests.signal.aborted) return;
        // Background comparisons never block the current report or Refresh.
        keys.slice(0, 3).forEach((key, i) => {
          if (this.values[i] == null) return;
          this.comparing.add(i);
          void query(key, 1)
            .then((r) => {
              if (id === this.seq) this.previous[i] = metric(r, i);
            })
            .catch(() => {
              /* A missing comparison leaves the current result intact. */
            })
            .finally(() => {
              if (id === this.seq) {
                this.comparing.delete(i);
                this.cd.markForCheck();
              }
            });
        });
      }
    } catch (e) {
      if (id === this.seq)
        this.error = this.requests.signal.aborted
          ? "Loading stopped. Select Refresh to try again."
          : "Unable to load venue data. " + String(e);
    } finally {
      clearTimeout(timer);
      if (id === this.seq) {
        this.busy = false;
        this.cd.markForCheck();
      }
    }
  }
  demographics(d: any[]) {
    const sums = ["male", "female"].map((k) =>
      d.reduce((sum: number, r: any) => sum + r[k], 0),
    );
    this.total = sums[0] + sums[1];
    this.cd.detectChanges();

    this.plot("trend", d, ["male", "female"], ["Male", "Female"]);
    if (this.total)
      this.charts.push(
        new Chart(document.getElementById("pie") as HTMLCanvasElement, {
          type: "doughnut",
          data: {
            labels: sums.map(
              (v, i) =>
                (i ? "Female " : "Male ") +
                Math.round((v / this.total) * 100) +
                "%",
            ),
            datasets: [{ data: sums, backgroundColor: ["#328783", "#96dfdc"] }],
          },
          options: {
            maintainAspectRatio: false,
            plugins: { legend: { position: "bottom" } },
          },
        }),
      );
  }
  plot(id: string, data: any[], fields: string[], labels: string[]) {
    this.charts.push(
      new Chart(document.getElementById(id) as HTMLCanvasElement, {
        type: "line",
        data: {
          labels: data.map((r) => this.time(r.utc)),
          datasets: fields.map((k, i) => ({
            label: labels[i],
            data: data.map((r) => r[k]),
            borderColor: i ? "#73d6d2" : "#278e8b",
            backgroundColor: "#48b2ad14",
            fill: true,
            tension: 0.28,
            pointRadius: 2,
            borderWidth: 2,
          })),
        },
        options: {
          maintainAspectRatio: false,
          interaction: { intersect: false, mode: "index" },
          scales: {
            y: { beginAtZero: true, grid: { color: "#edf2f3" } },
            x: { grid: { display: false }, ticks: { maxTicksLimit: 9 } },
          },
          plugins: { legend: { align: "end" } },
        },
      }),
    );
  }
  format(i: number) {
    const v = i === 0 ? (this.live ?? this.values[i]) : this.values[i];
    if (v == null)
      return this.pending.has(["occupancy", "footfall", "dwell"][i])
        ? "Loading…"
        : "—";
    const t = Math.round(v * 60);
    return i === 2
      ? Math.floor(t / 60) + "m " + (t % 60) + "s"
      : v.toLocaleString();
  }
  compare(i: number) {
    const p = this.previous[i],
      v = this.values[i];
    if (!i && this.live != null) return "Site total · live";
    if (this.comparing.has(i)) return "Comparing…";
    if (v == null) return "";
    if (p == null || v == null) return "Comparison unavailable";
    return (
      (p ? Math.round(((v - p) * 100) / p) + "%" : v ? "+" + v : "No change") +
      " vs previous day"
    );
  }
}
bootstrapApplication(Dashboard);
