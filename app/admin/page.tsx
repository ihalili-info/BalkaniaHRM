"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import "./admin.css";
import { Icon } from "../../components/icons";
import { DateInput, parseDateInput } from "../../components/date-input";
import {
  SWAP_STATUS_LABELS,
  addDays,
  assignRotation,
  clearDrafts,
  copyPreviousWeek,
  decideShiftSwap,
  deleteRosterShift,
  deleteRotation,
  deleteRotationAssignment,
  endRotationAssignment,
  fillRoster,
  LATE_GRACE_MINUTES,
  formatLate,
  formatShiftTime,
  matchShiftsToAttendance,
  listDaysOff,
  listHolidaysBetween,
  listRosterLeave,
  recordLeaveForEmployee,
  removeDayOff,
  setDayOff,
  listRosterShifts,
  listRotationAssignments,
  listRotations,
  listScheduleAssignments,
  listShiftSwaps,
  listTeamDefaults,
  publishRoster,
  rotationScheduleOn,
  saveRosterShift,
  saveRotation,
  setEmployeeSchedule,
  setTeamSchedule,
  shiftHours,
  toIsoDate,
  weekStart,
  type DayOff,
  type RosterLeave,
  type RosterShift,
  type Rotation,
  type RotationAssignment,
  type ShiftSwap,
} from "../../lib/roster-service";
import { getCurrentSession, onAuthStateChange, signInWithPassword, signOut, supabaseConfigured } from "../../lib/auth-service";
import { getLeaveBalances, getLeaveRequests, getMyProfile, submitLeaveRequest } from "../../lib/employee-service";
import type { LeaveBalance, LeaveRequestInput, LeaveRequestRecord } from "../../lib/domain";
import { errorMessage } from "../../lib/errors";
import { splitFullName } from "../../lib/names";
import { recordAttendanceAt } from "../../lib/attendance-service";
import { downloadCsv } from "../../lib/csv";
import { APP_LOCALE, formatCsvDate } from "../../lib/locale";
import {
  CANDIDATE_STAGE_LABELS,
  CANDIDATE_STAGES,
  EMPLOYMENT_TYPE_LABELS,
  JOB_STATUS_LABELS,
  addCandidateNote,
  createCandidate,
  createJob,
  deleteCandidate,
  deleteCandidateNote,
  getCandidateCvUrl,
  linkHiredEmployee,
  listCandidateNotes,
  listCandidates,
  listJobs,
  setCandidateStage,
  setJobArchived,
  updateCandidate,
  updateJob,
  uploadCandidateCv,
  type Candidate,
  type CandidateNote,
  type CandidateStage,
  type EmploymentType,
  type Job,
  type JobStatus,
} from "../../lib/recruitment-service";
import {
  importEmployees,
  parseEmployeeRows,
  readEmployeeSheet,
  updateEmployeesFromFile,
  updateSummary,
  type ImportMode,
  type ImportOutcome,
  type ImportRow,
  type ImportTeam,
} from "../../lib/employee-import";
import type { AttendanceEventType, Profile } from "../../lib/domain";
import {
  addHoliday,
  assignAsset,
  cancelLeaveRequest,
  createAsset,
  createAttendanceLocation,
  createEmployee,
  createTeam,
  createWorkSchedule,
  deleteAsset,
  deleteAttendanceDevice,
  deleteEmployee,
  deleteDisciplinaryAction,
  deleteHoliday,
  deleteWorkSchedule,
  getDashboardStats,
  getEmployeeDetails,
  getEmployeeEmail,
  issueDisciplinaryAction,
  listAdminHolidays,
  listAssetHistory,
  listAssets,
  listAttendanceDevices,
  listAttendanceLocations,
  listAttendanceEntriesByOthers,
  listAttendanceSessions,
  listDisciplinaryActions,
  listEmployees,
  listLeaveBalances,
  listSickLeave,
  currentSickYearStart,
  listManagers,
  listPendingLeaveRequests,
  listReviewedLeaveRequests,
  listTeamLeadCandidates,
  listTeams,
  getGeofenceEnforced,
  setGeofenceEnforced,
  teamTree,
  teamWithSubTeams,
  listTimesheet,
  listUpcomingLeave,
  listWorkSchedules,
  purgeEmployee,
  regenerateDevicePin,
  registerDevice,
  returnAsset,
  reviewLeaveRequest,
  listAnnualLeaveAvailable,
  listBookedFutureLeave,
  seedBankHolidays,
  sendPasswordReset,
  setAssetRetired,
  setDeviceActive,
  setEmployeeActive,
  saveLeavingDetails,
  getLeavingDetails,
  listLeavingDetails,
  LEAVING_REASONS,
  type LeavingDetails,
  type LeavingReason,
  setLeaveBalance,
  setPhoneClockOut as savePhoneClockOut,
  setLeaveEntitlement,
  setOpeningLeaveBalance,
  updateAttendanceLocation,
  updateEmployee,
  updateWorkSchedule,
  updateEmployeeEmail,
  updateTeam,
  upsertEmployeeDetails,
  type AdminAsset,
  type AdminAttendanceLocation,
  type AdminAttendanceSession,
  type AttendanceEntryByOther,
  type AdminDevice,
  type AssetAssignmentRecord,
  type AssetCategory,
  type AssetStatus,
  type AdminDisciplinaryAction,
  type AdminEmployee,
  type AdminHoliday,
  type AdminLeaveBalance,
  type AdminLeaveRequest,
  type AdminManagerOption,
  type AdminTeam,
  type AdminTimesheetRow,
  type AdminWorkSchedule,
  type DashboardStats,
  type DisciplinarySeverity,
  type RegisteredDevice,
} from "../../lib/admin-service";
import {
  addPayslipLineItem,
  createPayrollPeriod,
  deletePayslipLineItem,
  deletePayrollPeriod,
  finalizePayrollPeriod,
  generatePayslips,
  listEmployeeCompensation,
  listPayrollPeriods,
  listPayslipLineItems,
  listPayslips,
  markPayrollPeriodPaid,
  upsertEmployeeCompensation,
  type AdminCompensation,
  type AdminPayrollPeriod,
  type AdminPayslip,
  type AdminPayslipLineItem,
  type PayrollPeriodStatus,
  type PayType,
  type PayslipLineType,
} from "../../lib/payroll-service";
import {
  CERTIFICATE_ACCEPT,
  STATUTORY_SICK_DAYS,
  getMedicalCertificateUrl,
  getStatutorySickPaySummary,
  uploadMedicalCertificate,
  type StatutorySickPay,
} from "../../lib/sick-leave-service";

type Module =
  | "dashboard"
  | "organization"
  | "employees"
  | "teams"
  | "documents"
  | "training"
  | "recruitment"
  | "leaves"
  | "holidays"
  | "disciplinary"
  | "performance"
  | "payroll"
  | "attendance"
  | "timesheets"
  | "schedules"
  | "devices"
  | "locations"
  | "assets"
  | "settings"
  | "integrations";
type AuthStatus = "loading" | "signedOut" | "forbidden" | "deactivated" | "signedIn";

type ModuleEntry = [Module, string, Parameters<typeof Icon>[0]["name"]];

const moduleGroups: Array<{ label: string; items: ModuleEntry[] }> = [
  { label: "MAIN", items: [["dashboard", "Dashboard", "layout"]] },
  {
    label: "COMPANY",
    items: [
      ["organization", "Organization", "building"],
      ["employees", "Staff Directory", "user"],
      ["teams", "Teams", "users"],
      ["documents", "Documents", "archive"],
      ["training", "Training & Certifications", "graduationCap"],
    ],
  },
  {
    label: "EMPLOYEES",
    items: [
      ["recruitment", "Recruitment", "userPlus"],
      ["leaves", "Leave management", "calendar"],
      ["holidays", "Bank holidays", "calendar"],
      ["disciplinary", "Disciplinary", "warning"],
      ["performance", "Performance Review", "chart"],
      ["payroll", "Payroll", "creditCard"],
    ],
  },
  {
    label: "OPERATIONS",
    items: [
      ["attendance", "Attendance", "clock"],
      ["timesheets", "Timesheets", "chart"],
      ["schedules", "Work schedules", "swap"],
      ["devices", "Kiosk devices", "device"],
      ["locations", "Attendance locations", "building"],
      ["assets", "Asset Management", "briefcase"],
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      ["settings", "Settings", "settings"],
      ["integrations", "Integrations", "swap"],
    ],
  },
];

const modules: ModuleEntry[] = moduleGroups.flatMap((group) => group.items);

export default function AdminPage() {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const configured = supabaseConfigured();

  useEffect(() => {
    if (!configured) {
      setStatus("signedOut");
      return;
    }
    let active = true;

    async function evaluate(hasSession: boolean) {
      if (!hasSession) {
        setProfile(null);
        setStatus("signedOut");
        return;
      }
      try {
        const p = await getMyProfile();
        if (!active) return;
        if (p && !p.active) {
          setStatus("deactivated");
        } else if (p && (p.role === "manager" || p.role === "team_lead" || p.role === "hr_admin")) {
          setProfile(p);
          setStatus("signedIn");
        } else {
          setStatus("forbidden");
        }
      } catch {
        if (active) setStatus("forbidden");
      }
    }

    getCurrentSession().then((session) => {
      if (active) void evaluate(!!session);
    });
    const unsubscribe = onAuthStateChange((session) => void evaluate(!!session));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [configured]);

  if (status === "loading") {
    return (
      <main className="admin-auth-screen">
        <Icon name="spinner" size={24} className="spin" />
      </main>
    );
  }

  if (status === "forbidden") {
    return (
      <main className="admin-auth-screen">
        <Icon name="warning" size={36} className="warn-icon" />
        <h1>Access restricted</h1>
        <p className="muted">This portal is limited to managers and HR administrators.</p>
        <button className="outline-button" onClick={() => signOut()}>Sign out</button>
      </main>
    );
  }

  if (status === "deactivated") {
    return (
      <main className="admin-auth-screen">
        <Icon name="warning" size={36} className="warn-icon" />
        <h1>Account deactivated</h1>
        <p className="muted">Your account has been deactivated. Contact another HR administrator if you believe this is a mistake.</p>
        <button className="outline-button" onClick={() => signOut()}>Sign out</button>
      </main>
    );
  }

  if (status !== "signedIn" || !profile) {
    return <AdminLogin configured={configured} />;
  }

  return <AdminShell profile={profile} />;
}

function AdminLogin({ configured }: { configured: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signInWithPassword(email, password);
    } catch (err) {
      setError(errorMessage(err, "Sign-in failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="admin-auth-screen">
      <div className="admin-brand"><img src="/icon.png" alt="" /><b>Balkania</b></div>
      <h1>Admin sign-in</h1>
      <p className="muted">Restricted to managers and HR administrators.</p>
      {!configured && (
        <p className="admin-notice warn">
          <Icon name="warning" size={15} /> Supabase environment variables are not set for this deployment.
        </p>
      )}
      <form className="admin-login-form" onSubmit={handleSubmit}>
        <label>
          Work email
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!configured} />
        </label>
        <label>
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!configured} />
        </label>
        {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
        <button className="primary-admin" type="submit" disabled={loading || !configured}>{loading ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}

// "employees" is included so supervisors can reach the staff directory to send
// password resets. RLS scopes the profiles they can read to their own people,
// and every HR-only action inside the module is gated on isHrAdmin.
// "recruitment" shows supervisors only the jobs HR put them on the hiring team for (RLS).
const MANAGER_MODULES: Module[] = ["attendance", "timesheets", "leaves", "disciplinary", "employees", "recruitment", "schedules"];

// Modules that only render a "coming in a later release" placeholder. They're
// kept out of the sidebar so the menu only offers things that work; drop an
// entry from this list once its module ships.
const UNBUILT_MODULES: Module[] = ["organization", "documents", "training", "performance", "integrations"];

function AdminShell({ profile }: { profile: Profile }) {
  // Team leads get the same portal view as managers, scoped by RLS to their
  // own team. What differs is authority, not navigation: only a manager can
  // reverse a decided leave request or withdraw a disciplinary action.
  const isManager = profile.role === "manager";
  const isTeamLead = profile.role === "team_lead";
  const isSupervisor = isManager || isTeamLead;
  const visibleGroups = moduleGroups
    .map((group) => ({
      label: group.label,
      items: group.items.filter(([id]) => !UNBUILT_MODULES.includes(id) && (!isSupervisor || MANAGER_MODULES.includes(id))),
    }))
    .filter((group) => group.items.length > 0);
  const [module, setModuleState] = useState<Module>(visibleGroups[0].items[0][0]);
  const [notice, setNotice] = useState("");
  // Below 800px the sidebar becomes an off-canvas drawer opened from the top bar.
  const [navOpen, setNavOpen] = useState(false);
  const currentGroup = moduleGroups.find((group) => group.items.some(([id]) => id === module));

  function setModule(next: Module) {
    setModuleState(next);
    setNavOpen(false);
  }

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <main className={`admin-shell${navOpen ? " nav-open" : ""}`}>
      <div className="admin-topbar">
        <button className="admin-menu-button" onClick={() => setNavOpen(true)} aria-label="Open menu" aria-expanded={navOpen}>
          <Icon name="menu" size={20} />
        </button>
        <div className="admin-brand"><img src="/icon-white.png" alt="" /><b>Balkania</b></div>
      </div>
      {navOpen && <div className="admin-nav-scrim" onClick={() => setNavOpen(false)} />}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-head">
          <div className="admin-brand"><img src="/icon-white.png" alt="" /><b>Balkania</b></div>
          <button className="admin-menu-button admin-menu-close" onClick={() => setNavOpen(false)} aria-label="Close menu">
            <Icon name="x" size={18} />
          </button>
        </div>
        {visibleGroups.map((group) => (
          <div className="sidebar-group" key={group.label}>
            <p>{group.label}</p>
            {group.items.map(([id, label, icon]) => (
              <button key={id} className={module === id ? "active" : ""} aria-current={module === id ? "page" : undefined} onClick={() => setModule(id)}>
                <Icon name={icon} size={17} />
                {label}
              </button>
            ))}
          </div>
        ))}
        <div className="sidebar-footer">
          <span>Signed in as {profile.fullName}</span>
          <a className="sidebar-signout" href="/?view=employee">
            <Icon name="qr" size={15} /> Check-in view
          </a>
          <button className="sidebar-signout" onClick={() => signOut()}>
            <Icon name="logout" size={15} /> Sign out
          </button>
        </div>
      </aside>
      <section className="admin-main">
        <header className="admin-header">
          <div>
            {currentGroup && currentGroup.label !== "MAIN" && <p className="eyebrow">{currentGroup.label}</p>}
            <h1>{modules.find(([id]) => id === module)?.[1]}</h1>
          </div>
          <div className="admin-actions">
            <span className="avatar" title={`Signed in as ${profile.fullName}`}>{initials(profile.fullName)}</span>
          </div>
        </header>
        {notice && <p className="admin-notice">{notice}</p>}
        {module === "dashboard" && <Dashboard onNavigate={setModule} />}
        {module === "organization" && (
          <EmptyPanel icon="building" title="Organization" note="Company structure, branches, and departments will live here." />
        )}
        {module === "employees" && (
          <Employees setNotice={setNotice} isHrAdmin={profile.role === "hr_admin"} isManager={profile.role === "manager"} currentUserId={profile.id} />
        )}
        {module === "teams" && <Teams setNotice={setNotice} />}
        {module === "documents" && (
          <EmptyPanel icon="archive" title="Documents" note="Employee and company document storage is coming in a later release." />
        )}
        {module === "training" && (
          <EmptyPanel icon="graduationCap" title="Training & Certifications" note="Course tracking and certification renewals are coming in a later release." />
        )}
        {module === "recruitment" && (
          <Recruitment setNotice={setNotice} isHrAdmin={profile.role === "hr_admin"} currentUserId={profile.id} />
        )}
        {module === "attendance" && (
          <Attendance setNotice={setNotice} canRecord={profile.role === "hr_admin" || profile.role === "manager"} currentUserId={profile.id} />
        )}
        {module === "timesheets" && <Timesheets setNotice={setNotice} />}
        {module === "leaves" && (
          <Leaves
            setNotice={setNotice}
            isHrAdmin={profile.role === "hr_admin"}
            isManager={isManager}
            isTeamLead={isTeamLead}
            currentUserId={profile.id}
          />
        )}
        {module === "holidays" && <Holidays setNotice={setNotice} />}
        {module === "disciplinary" && (
          <Disciplinary setNotice={setNotice} canWithdraw={profile.role === "hr_admin" || isManager} />
        )}
        {module === "performance" && (
          <EmptyPanel icon="chart" title="Performance Review" note="Goals, reviews, and feedback cycles are coming in a later release." />
        )}
        {module === "payroll" && <Payroll setNotice={setNotice} isHrAdmin={profile.role === "hr_admin"} />}
        {module === "schedules" && <WorkSchedules setNotice={setNotice} isHrAdmin={profile.role === "hr_admin"} isManager={isManager} currentUserId={profile.id} />}
        {module === "devices" && <Devices setNotice={setNotice} />}
        {module === "locations" && <AttendanceLocations setNotice={setNotice} />}
        {module === "assets" && <Assets setNotice={setNotice} />}
        {module === "settings" && <Settings setNotice={setNotice} />}
        {module === "integrations" && (
          <EmptyPanel icon="swap" title="Integrations" note="Connect third-party tools once this module is built." />
        )}
      </section>
    </main>
  );
}

type NoticeProps = { setNotice: (value: string) => void };

const ATTENDANCE_GROUPS: Array<{ key: string; label: string; states: string[]; tone: string }> = [
  { key: "working", label: "Working", states: ["working"], tone: "success" },
  { key: "break", label: "On break / lunch", states: ["on_break", "on_lunch"], tone: "pending" },
  { key: "done", label: "Finished", states: ["complete"], tone: "" },
];

function TodayAttendance({ stats }: { stats: DashboardStats }) {
  const timeOf = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(APP_LOCALE, { hour: "2-digit", minute: "2-digit" }) : "—");
  const grouped = ATTENDANCE_GROUPS.map((g) => ({ ...g, rows: stats.sessions.filter((s) => g.states.includes(s.state)) }));
  const rosterByEmployee = new Map(stats.rosterToday.map((r) => [r.shift.employeeId, r]));
  const late = stats.rosterToday.filter((r) => r.status === "late");
  const noShows = stats.rosterToday.filter((r) => r.status === "no_show");
  const usesRoster = stats.rosterToday.length > 0;

  return (
    <div className="today-attendance">
      <div className="attendance-chips">
        {grouped.map((g) => (
          <span key={g.key} className={`pill ${g.tone}`}>{g.label}: {g.rows.length}</span>
        ))}
        {usesRoster && <span className="pill pending">Late: {late.length}</span>}
        {usesRoster && <span className="pill danger">No-show: {noShows.length}</span>}
        <span className="pill">{usesRoster ? "Due in" : "Not in yet"}: {stats.notInYet.length - noShows.length}</span>
        <span className="pill">On leave: {stats.onLeave.length}</span>
      </div>
      {noShows.length > 0 && (
        <div className="admin-notice">
          <Icon name="warning" size={15} />
          <span>
            <b>No-show:</b> {noShows.map((r) => `${r.employeeName} (${formatShiftTime(r.shift)})`).join(", ")}
          </span>
        </div>
      )}

      {stats.sessions.length === 0 ? (
        <p className="muted small">Nobody has clocked in yet today.</p>
      ) : (
        <ul className="attendance-list">
          {grouped.flatMap((g) =>
            g.rows.map((row) => (
              <li key={row.id}>
                <span className="person-cell">
                  <i className="person-dot">{row.employeeName[0]}</i>
                  <span className="person-name">{row.employeeName}</span>
                </span>
                <span className={`pill ${g.tone}`}>{stateLabel(row.state)}</span>
                <span className="muted small">
                  In {timeOf(row.clockedInAt)}{row.clockedOutAt ? ` · Out ${timeOf(row.clockedOutAt)}` : ""}
                  {rosterByEmployee.get(row.employeeId) && <> · Shift {formatShiftTime(rosterByEmployee.get(row.employeeId)!.shift)}</>}
                  {rosterByEmployee.get(row.employeeId)?.status === "late" && (
                    <b className="late-flag"> · {formatLate(rosterByEmployee.get(row.employeeId)!.lateMinutes)}</b>
                  )}
                </span>
              </li>
            )),
          )}
        </ul>
      )}

      {stats.notInYet.length - noShows.length > 0 && (
        <details className="attendance-missing">
          <summary>{usesRoster ? "Rostered, not in yet" : "Not clocked in yet"} ({stats.notInYet.length - noShows.length})</summary>
          <p className="muted small">
            {usesRoster
              ? stats.rosterToday
                  .filter((r) => r.status === "awaiting" || r.status === "upcoming")
                  .map((r) => `${r.employeeName} (${formatShiftTime(r.shift)})`)
                  .join(", ")
              : stats.notInYet.map((e) => e.fullName).join(", ")}
          </p>
        </details>
      )}
      {stats.onLeave.length > 0 && (
        <p className="muted small">On leave today: {stats.onLeave.map((l) => l.employeeName).join(", ")}</p>
      )}
    </div>
  );
}

function Dashboard({ onNavigate }: { onNavigate: (module: Module) => void }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDashboardStats()
      .then((s) => active && setStats(s))
      .catch((err) => active && setError(errorMessage(err, "Couldn't load dashboard data.")));
    return () => {
      active = false;
    };
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!stats) return <LoadingPanel />;

  return (
    <>
      <div className="admin-stats">
        <Stat label="Active employees" value={String(stats.totalEmployees)} note="Excluding kiosk accounts" />
        <Stat label="Working now" value={String(stats.workingNow)} note="Clocked in, incl. breaks" />
        <Stat label="Leave requests" value={String(stats.pendingLeave)} note="Awaiting review" />
        <Stat label="Attendance rate" value={`${stats.attendanceRate}%`} note="Clocked in today, excl. on leave" />
      </div>
      <div className="admin-grid">
        <section className="panel wide">
          <div className="panel-title">
            <h2>Today&apos;s attendance</h2>
            <button onClick={() => onNavigate("attendance")}>View report <Icon name="chevronRight" size={14} /></button>
          </div>
          <TodayAttendance stats={stats} />
        </section>
        <section className="panel">
          <div className="panel-title"><h2>Quick actions</h2></div>
          <button className="quick" onClick={() => onNavigate("employees")}><Icon name="plus" size={15} /> Add employee</button>
          <button className="quick" onClick={() => onNavigate("leaves")}><Icon name="check" size={15} /> Review leave</button>
          <button className="quick" onClick={() => onNavigate("devices")}><Icon name="device" size={15} /> Manage kiosk</button>
        </section>
        <section className="panel">
          <div className="panel-title"><h2>Expiring items</h2></div>
          <p className="muted">No contracts or documents require attention.</p>
        </section>
      </div>
    </>
  );
}

function Employees({ setNotice, isHrAdmin, isManager, currentUserId }: NoticeProps & { isHrAdmin: boolean; isManager: boolean; currentUserId: string }) {
  const [rows, setRows] = useState<AdminEmployee[] | null>(null);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [tab, setTab] = useState<"active" | "former">("active");
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [search, setSearch] = useState("");
  const [editingEmployee, setEditingEmployee] = useState<AdminEmployee | null>(null);
  const [deactivatingEmployee, setDeactivatingEmployee] = useState<AdminEmployee | null>(null);
  // Leaving date / reason per employee (HR only; empty for everyone else).
  const [leaving, setLeaving] = useState<Map<string, LeavingDetails>>(new Map());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  function load() {
    listEmployees()
      .then((data) => setRows(data))
      .catch((err) => setError(errorMessage(err, "Couldn't load employees.")));
    if (isHrAdmin) {
      listLeavingDetails()
        .then(setLeaving)
        .catch(() => setLeaving(new Map()));
    }
    // Teams are only used to show every team a manager oversees, so a failure
    // here just falls back to the single team on the profile.
    listTeams()
      .then(setTeams)
      .catch(() => setTeams([]));
  }

  useEffect(() => {
    load();
  }, []);

  // A manager can manage several teams (teams.manager_id), while profiles.team_id
  // holds only the one team they sit on. Show all of them, own team first.
  function teamLabel(row: AdminEmployee): string {
    if (row.role !== "manager") return row.teamName ?? "—";
    const names = teams.filter((t) => t.managerId === row.id).map((t) => t.name);
    if (row.teamName && !names.includes(row.teamName)) names.unshift(row.teamName);
    return names.length > 0 ? names.join(", ") : "—";
  }

  function leavingLabel(employeeId: string): string | null {
    const left = leaving.get(employeeId);
    if (!left?.leavingDate) return null;
    return `Left ${formatDate(left.leavingDate)}${left.leavingReason ? ` · ${LEAVING_REASONS[left.leavingReason]}` : ""}`;
  }

  const visibleRows =
    rows?.filter(
      (row) => (tab === "active" ? row.active : !row.active) && matchesSearch(search, row.fullName, row.employeeCode, row.role.replace("_", " "), teamLabel(row)),
    ) ?? null;

  function handleExport() {
    if (!rows || rows.length === 0) {
      setNotice("No employees to export yet.");
      return;
    }
    setExporting(true);
    try {
      downloadCsv(
        `employees-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Name", "Surname", "Employee code", "Role", "Team", "Status", "Start date", "Leaving date", "Leaving reason"],
        rows.map((row) => {
          const left = leaving.get(row.id);
          return [
            row.firstName,
            row.lastName,
            row.employeeCode,
            row.role,
            teamLabel(row) === "—" ? "" : teamLabel(row),
            row.active ? "Active" : "Former",
            row.startDate ? formatCsvDate(row.startDate) : "",
            left?.leavingDate ? formatCsvDate(left.leavingDate) : "",
            left?.leavingReason ? LEAVING_REASONS[left.leavingReason] : "",
          ];
        }),
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleSendReset(row: AdminEmployee) {
    if (!window.confirm(`Email ${row.fullName} a password reset link? Their current password keeps working until they use it.`)) return;
    setBusyId(row.id);
    try {
      const email = await sendPasswordReset(row.id);
      setNotice(`Password reset sent to ${email}.`);
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't send the reset email."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(row: AdminEmployee) {
    // Deactivating asks for the leaving date first (DeactivateEmployeeModal).
    if (row.active) {
      setDeactivatingEmployee(row);
      return;
    }
    const left = leaving.get(row.id);
    if (
      !window.confirm(
        `Reactivate ${row.fullName}? They'll be able to sign in again.${left?.leavingDate ? ` Their leaving date (${formatDate(left.leavingDate)}) will be cleared.` : ""}`,
      )
    ) {
      return;
    }
    setBusyId(row.id);
    try {
      await setEmployeeActive(row.id, true);
      if (left?.leavingDate) await saveLeavingDetails(row.id, { leavingDate: null, leavingReason: null, leavingNotes: null });
      setNotice(`${row.fullName} was reactivated.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the employee's status."));
    } finally {
      setBusyId(null);
    }
  }

  // Managers can't edit profiles, but can let their reports clock out from the
  // app (set_phone_clock_out checks they actually manage this person).
  async function handlePhoneClockOut(row: AdminEmployee, enabled: boolean) {
    setBusyId(row.id);
    try {
      await savePhoneClockOut(row.id, enabled);
      setNotice(enabled ? `${row.fullName} can now clock out from their phone.` : `${row.fullName} must clock out at the kiosk again.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't change phone clock-out."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(row: AdminEmployee) {
    if (!window.confirm(`Permanently delete ${row.fullName}? This cannot be undone and is blocked if they have any attendance, leave, or disciplinary history — use Deactivate for former employees instead.`)) return;
    setBusyId(row.id);
    try {
      await deleteEmployee(row.id);
      setNotice(`${row.fullName} was deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the employee."));
    } finally {
      setBusyId(null);
    }
  }

  async function handlePurge(row: AdminEmployee) {
    if (
      !window.confirm(
        `Permanently purge ${row.fullName}? This deletes their account AND all attendance, leave, and disciplinary records. This cannot be undone. It's refused if they have attendance or leave from the last 3 years (4 for sick leave), which Irish law requires you to keep — use Deactivate for former employees.`,
      )
    )
      return;
    setBusyId(row.id);
    try {
      await purgeEmployee(row.id);
      setNotice(`${row.fullName} and all their records were purged.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't purge the employee."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Toolbar
        action={isHrAdmin ? "Add employee" : undefined}
        onAction={isHrAdmin ? () => setShowAddModal(true) : undefined}
        onExport={handleExport}
        exporting={exporting}
        onImport={isHrAdmin ? () => setShowImportModal(true) : undefined}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search name, code, role or team"
      />
      {showImportModal && (
        <ImportEmployeesModal
          existingEmployees={rows?.map((r) => ({ id: r.id, fullName: r.fullName })) ?? []}
          onClose={() => setShowImportModal(false)}
          onDone={() => load()}
        />
      )}
      {isHrAdmin && (
        <div className="module-tabs">
          <button className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>Active</button>
          <button className={tab === "former" ? "active" : ""} onClick={() => setTab("former")}>Former</button>
        </div>
      )}
      {showAddModal && (
        <AddEmployeeModal
          onClose={() => setShowAddModal(false)}
          onCreated={(employee) => {
            setShowAddModal(false);
            load();
            setNotice(`Invited ${employee.fullName}. They'll receive an email to set their password.`);
          }}
        />
      )}
      {deactivatingEmployee && (
        <DeactivateEmployeeModal
          employee={deactivatingEmployee}
          onClose={() => setDeactivatingEmployee(null)}
          onDone={(message) => {
            setDeactivatingEmployee(null);
            setNotice(message);
            load();
          }}
        />
      )}
      {editingEmployee && (
        <EditEmployeeModal
          employee={editingEmployee}
          onClose={() => setEditingEmployee(null)}
          onSaved={(employee) => {
            setEditingEmployee(null);
            load();
            setNotice(`${employee.fullName} was updated.`);
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !visibleRows ? (
        <LoadingPanel />
      ) : visibleRows.length === 0 ? (
        search.trim() ? (
          <EmptyPanel icon="search" title="No matches" note={`No employees match "${search.trim()}".`} />
        ) : (
          <EmptyPanel
            icon="users"
            title={tab === "active" ? "No employees yet" : "No former employees"}
            note={tab === "active" ? "Add or import employees to see them here." : "Deactivated employees will appear here."}
          />
        )
      ) : (
        <section className="panel">
          <div className="table-head cols-5"><b>Employee</b><b>Code</b><b>Role</b><b>Team</b><b className="actions-head">Actions</b></div>
          {visibleRows.map((row) => (
            <div className="table-row cols-5" key={row.id}>
              <span className="person-cell">
                <i className="person-dot">{row.fullName[0]}</i>
                <span className="person-name">{row.fullName}</span>
                {!row.active && <span className="pill">Inactive</span>}
                {!row.active && leavingLabel(row.id) && <em className="asset-sub leaving-sub">{leavingLabel(row.id)}</em>}
                {isHrAdmin && !row.active && (
                  <button className="purge-link" disabled={busyId === row.id} onClick={() => handlePurge(row)}>
                    Purge all data
                  </button>
                )}
              </span>
              <span>{row.employeeCode}</span>
              <span className="capitalize">{row.role.replace("_", " ")}</span>
              <span className="team-cell">{teamLabel(row)}</span>
              <span className="row-actions">
                {isManager && row.id !== currentUserId && row.active && (
                  <label
                    className="phone-clock-out-toggle"
                    title={row.selfServiceAttendance ? "Already uses the app for all attendance (set by HR)" : "Let them clock out from their phone when the kiosk isn't reachable"}
                  >
                    <input
                      type="checkbox"
                      checked={row.phoneClockOut || row.selfServiceAttendance}
                      disabled={busyId === row.id || row.selfServiceAttendance}
                      onChange={(e) => handlePhoneClockOut(row, e.target.checked)}
                    />
                    Phone clock-out
                  </label>
                )}
                <button
                  className="icon-action"
                  disabled={busyId === row.id || !row.active}
                  onClick={() => handleSendReset(row)}
                  aria-label={`Send ${row.fullName} a password reset`}
                  title={row.active ? "Send password reset" : "Inactive employees can't sign in"}
                >
                  <Icon name="mail" size={15} />
                </button>
                {isHrAdmin && (
                  <>
                    <button className="icon-action" disabled={busyId === row.id} onClick={() => setEditingEmployee(row)} aria-label={`Edit ${row.fullName}`}>
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      className="icon-action"
                      disabled={busyId === row.id}
                      onClick={() => handleToggleActive(row)}
                      aria-label={row.active ? `Deactivate ${row.fullName}` : `Reactivate ${row.fullName}`}
                    >
                      <Icon name={row.active ? "logout" : "check"} size={15} />
                    </button>
                    <button className="icon-action reject" disabled={busyId === row.id} onClick={() => handleDelete(row)} aria-label={`Delete ${row.fullName}`}>
                      <Icon name="trash" size={15} />
                    </button>
                  </>
                )}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function ImportEmployeesModal({
  existingEmployees,
  onClose,
  onDone,
}: {
  existingEmployees: Array<{ id: string; fullName: string }>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<ImportMode>("create");
  // Kept so switching mode re-reads the same file without picking it again.
  const [source, setSource] = useState<{ sheet: unknown[][]; teams: ImportTeam[] } | null>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [outcomes, setOutcomes] = useState<ImportOutcome[] | null>(null);
  // Yearly allowances that keep accruing on top of the imported remaining days.
  // Defaults are the Irish statutory minimums for full-time staff (4 working
  // weeks annual leave; 5 days statutory sick leave).
  const [annualEntitlement, setAnnualEntitlement] = useState("20");
  const [sickEntitlement, setSickEntitlement] = useState("5");

  function applyParse(next: { sheet: unknown[][]; teams: ImportTeam[] }, nextMode: ImportMode) {
    setFileError(null);
    try {
      const parsed = parseEmployeeRows(next.sheet, next.teams, existingEmployees, nextMode);
      if (parsed.length === 0) throw new Error("No employee rows found in the file.");
      setRows(parsed);
      // In create mode, rows that may duplicate an existing person start unticked
      // so including them is a conscious choice.
      setSelected(
        new Set(
          parsed
            .filter((r) => r.errors.length === 0 && (nextMode === "update" || !r.warnings.some((w) => w.includes("already in the directory"))))
            .map((r) => r.rowNumber),
        ),
      );
    } catch (err) {
      setRows(null);
      setFileError(errorMessage(err, "Couldn't read that file. Use an .xlsx file."));
    }
  }

  async function handleFile(file: File) {
    setFileError(null);
    setRows(null);
    try {
      const [sheet, teams] = await Promise.all([readEmployeeSheet(file), listTeams()]);
      const next = { sheet, teams };
      setSource(next);
      applyParse(next, mode);
    } catch (err) {
      setFileError(errorMessage(err, "Couldn't read that file. Use an .xlsx file."));
    }
  }

  function switchMode(next: ImportMode) {
    setMode(next);
    if (source) applyParse(source, next);
  }

  function toggle(rowNumber: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  }

  async function handleImport() {
    if (!rows) return;
    const chosen = rows.filter((r) => selected.has(r.rowNumber) && r.errors.length === 0);
    if (chosen.length === 0) return;
    const annual = Number(annualEntitlement);
    const sick = Number(sickEntitlement);
    if (hasLeaveColumns && (!Number.isFinite(annual) || annual < 0 || !Number.isFinite(sick) || sick < 0)) {
      setFileError("Yearly allowances must be zero or more.");
      return;
    }
    const confirmText =
      mode === "create"
        ? `Create ${chosen.length} employee${chosen.length === 1 ? "" : "s"} and email each of them an invite to set their password? Emails are sent immediately and can't be recalled.`
        : `Update ${chosen.length} existing employee${chosen.length === 1 ? "" : "s"} from the file? Filled-in cells overwrite what's saved now (start date, team, personal details, leave balances); blank cells are left alone. No emails are sent.`;
    if (!window.confirm(confirmText)) return;
    setProgress({ done: 0, total: chosen.length });
    const leave = { annualEntitlement: annual, sickEntitlement: sick };
    const onProgress = (done: number, total: number) => setProgress({ done, total });
    const results = mode === "create" ? await importEmployees(chosen, leave, onProgress) : await updateEmployeesFromFile(chosen, leave, onProgress);
    setOutcomes(results);
    setProgress(null);
    onDone();
  }

  const importing = progress !== null;
  const selectedCount = rows?.filter((r) => selected.has(r.rowNumber) && r.errors.length === 0).length ?? 0;
  const failed = outcomes?.filter((o) => !o.ok) ?? [];
  const warned = outcomes?.filter((o) => o.ok && o.warning) ?? [];
  const hasLeaveColumns = rows?.some((r) => r.annualRemaining !== null || r.sickRemaining !== null) ?? false;

  return (
    <div className="admin-modal-overlay" onClick={importing ? undefined : onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Import employees</h2>
          <button className="icon-action" onClick={onClose} disabled={importing} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>

        {outcomes ? (
          <>
            <p>
              <b>{outcomes.length - failed.length}</b> {mode === "create" ? "invited" : "updated"}
              {failed.length > 0 && <>, <b>{failed.length}</b> failed</>}.
            </p>
            {failed.length > 0 && (
              <ul className="import-list">
                {failed.map((o) => (
                  <li key={o.row.rowNumber}>Row {o.row.rowNumber} — {o.row.fullName} ({o.row.email}): {o.message}</li>
                ))}
              </ul>
            )}
            {warned.length > 0 && (
              <>
                <p className="muted small">
                  {mode === "create" ? "Invited" : "Updated"}, but some data needs fixing by hand (Staff Directory or Leave management):
                </p>
                <ul className="import-list">
                  {warned.map((o) => (
                    <li key={o.row.rowNumber}>Row {o.row.rowNumber} — {o.row.fullName}: {o.warning}</li>
                  ))}
                </ul>
              </>
            )}
            <div className="admin-modal-actions">
              <button className="primary-admin" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            <div className="module-tabs import-mode-tabs">
              <button className={mode === "create" ? "active" : ""} onClick={() => switchMode("create")} disabled={importing}>
                Add new employees
              </button>
              <button className={mode === "update" ? "active" : ""} onClick={() => switchMode("update")} disabled={importing}>
                Update existing employees
              </button>
            </div>
            {mode === "update" && (
              <p className="admin-notice warn">
                <Icon name="warning" size={15} />
                Matches rows to people already in the directory by full name and fills in start date, team, date of birth, phone, address
                and leave balances. Blank cells are left unchanged. No invites are sent.
              </p>
            )}
            <p className="muted small">
              Upload an .xlsx file with a heading row. Used columns: Name &amp; Surname (or Name + Surname), Email, Team, Start Date, Date of Birth, Phone Number, Address, City,
              Annual Leave and Sick Leave (days remaining today). Everyone is added as an Employee; other columns (gender, age) are ignored.
            </p>
            <input
              type="file"
              accept=".xlsx"
              disabled={importing}
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            {fileError && <p className="form-error"><Icon name="warning" size={14} />{fileError}</p>}

            {rows && (
              <>
                <p className="muted small">
                  {rows.length} rows read · {rows.filter((r) => r.errors.length > 0).length} with errors (can&apos;t be imported) · {selectedCount} selected
                </p>
                {hasLeaveColumns && (
                  <div className="admin-login-form import-leave-options">
                    <label>
                      Annual leave allowance <span className="field-optional">days per year</span>
                      <input type="number" min={0} step={0.5} value={annualEntitlement} onChange={(e) => setAnnualEntitlement(e.target.value)} disabled={importing} />
                    </label>
                    <label>
                      Sick leave allowance <span className="field-optional">days per year</span>
                      <input type="number" min={0} step={0.5} value={sickEntitlement} onChange={(e) => setSickEntitlement(e.target.value)} disabled={importing} />
                    </label>
                    <p className="muted small">
                      Each person&apos;s balance today is set to the days in the file. The allowance above keeps adding 1/12 on the last day of each month,
                      until the leave year resets on 1 April. Blank cells mean no balance is set for that leave type.
                    </p>
                  </div>
                )}
                <div className="import-table">
                  {rows.map((r) => (
                    <label key={r.rowNumber} className={`import-row${r.errors.length ? " has-error" : ""}`}>
                      <input
                        type="checkbox"
                        checked={selected.has(r.rowNumber) && r.errors.length === 0}
                        disabled={r.errors.length > 0 || importing}
                        onChange={() => toggle(r.rowNumber)}
                      />
                      <span>
                        {mode === "create" ? (
                          <>
                            <b>{r.fullName || "(no name)"}</b> · {r.email || "(no email)"} · {r.teamName || "no team"}
                            {r.annualRemaining !== null && <> · {r.annualRemaining} annual</>}
                            {r.sickRemaining !== null && <> · {r.sickRemaining} sick</>}
                          </>
                        ) : (
                          <>
                            <b>{r.fullName || "(no name)"}</b>
                            {r.employeeId && <> → {updateSummary(r).join(", ") || "nothing to update"}</>}
                          </>
                        )}
                        {r.errors.map((m) => <em key={m} className="import-error"> {m}.</em>)}
                        {r.warnings.map((m) => <em key={m} className="import-warning"> {m}.</em>)}
                      </span>
                    </label>
                  ))}
                </div>
              </>
            )}

            <div className="admin-modal-actions">
              <button type="button" className="outline-button" onClick={onClose} disabled={importing}>Cancel</button>
              <button className="primary-admin" onClick={handleImport} disabled={importing || selectedCount === 0}>
                {importing
                  ? `${mode === "create" ? "Inviting" : "Updating"} ${progress!.done}/${progress!.total}…`
                  : mode === "create"
                    ? `Import ${selectedCount || ""} & send invites`
                    : `Update ${selectedCount || ""} employees`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AddEmployeeModal({
  onClose,
  onCreated,
  initial,
}: {
  onClose: () => void;
  onCreated: (employee: AdminEmployee) => void;
  // Pre-fill, e.g. when hiring a candidate from Recruitment.
  initial?: { fullName?: string; email?: string; teamId?: string | null; phoneNumber?: string };
}) {
  // A candidate only has a single name, so split it as a starting point.
  const [firstName, setFirstName] = useState(() => splitFullName(initial?.fullName ?? "").firstName);
  const [lastName, setLastName] = useState(() => splitFullName(initial?.fullName ?? "").lastName);
  const [email, setEmail] = useState(initial?.email ?? "");
  const [role, setRole] = useState("employee");
  const [teamId, setTeamId] = useState(initial?.teamId ?? "");
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [attendanceLocationId, setAttendanceLocationId] = useState("");
  const [attendanceLocations, setAttendanceLocations] = useState<AdminAttendanceLocation[]>([]);
  const [selfServiceAttendance, setSelfServiceAttendance] = useState(false);
  const [phoneClockOut, setPhoneClockOut] = useState(false);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [ppsNumber, setPpsNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phoneNumber, setPhoneNumber] = useState(initial?.phoneNumber ?? "");
  const [address, setAddress] = useState("");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listTeams()
      .then(setTeams)
      .catch(() => setTeams([]));
    listAttendanceLocations()
      .then(setAttendanceLocations)
      .catch(() => setAttendanceLocations([]));
  }, []);

  const teamRequired = role !== "kiosk";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (teamRequired && !teamId) {
      setError("Choose a team.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const employee = await createEmployee({
        firstName,
        lastName,
        email,
        role,
        teamId: teamId || null,
        attendanceLocationId: attendanceLocationId || null,
        selfServiceAttendance,
        startDate,
        ppsNumber,
        dateOfBirth,
        phoneNumber,
        address,
        placeOfBirth,
      });
      if (phoneClockOut && !selfServiceAttendance) {
        await savePhoneClockOut(employee.id, true);
        employee.phoneClockOut = true;
      }
      onCreated(employee);
    } catch (err) {
      setError(errorMessage(err, "Couldn't create the employee."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Add employee</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">Creates a profile and emails an invite so they can set their password. Employee code is generated automatically.</p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <h3 className="form-section">Employment</h3>
          <label>
            Name
            <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Surname
            <input required value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Work email
            <input type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} disabled={saving} />
          </label>
          <label>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value)} disabled={saving}>
              <option value="employee">Employee</option>
              <option value="team_lead">Team lead</option>
              <option value="manager">Manager</option>
              <option value="hr_admin">HR admin</option>
              <option value="kiosk">Kiosk</option>
            </select>
          </label>
          {teamRequired && (
            <label>
              Team
              <select required value={teamId} onChange={(e) => setTeamId(e.target.value)} disabled={saving}>
                <option value="">Select a team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Start date
            <DateInput required value={startDate} onChange={setStartDate} disabled={saving} />
            <small className="field-hint">Leave accrues from this date — use their actual first day.</small>
          </label>
          <label>
            Attendance location <span className="field-optional">optional</span>
            <select value={attendanceLocationId} onChange={(e) => setAttendanceLocationId(e.target.value)} disabled={saving}>
              <option value="">Unassigned</option>
              {attendanceLocations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <small className="field-hint">Needed for &quot;office&quot; clock-in from the app, to confirm they&apos;re nearby.</small>
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={selfServiceAttendance} onChange={(e) => setSelfServiceAttendance(e.target.checked)} disabled={saving} />
            <span>
              Allow self-service clock-in (skip the kiosk)
              <small className="field-hint">Off by default — everyone else clocks in at the shared kiosk. Turn on for remote or trusted staff.</small>
            </span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={phoneClockOut || selfServiceAttendance}
              onChange={(e) => setPhoneClockOut(e.target.checked)}
              disabled={saving || selfServiceAttendance}
            />
            <span>
              Allow clock-out from the app
              <small className="field-hint">
                Clock in at the kiosk, clock out from their phone, for drivers back after hours or staff who finish when the office is locked.
                Their location is saved with the clock-out for review.
              </small>
            </span>
          </label>
          <h3 className="form-section">Personal details <span className="field-optional">optional — can be completed later</span></h3>
          <label>
            PPS number
            <input value={ppsNumber} onChange={(e) => setPpsNumber(e.target.value)} disabled={saving} placeholder="1234567A" />
          </label>
          <label>
            Date of birth
            <DateInput value={dateOfBirth} onChange={setDateOfBirth} disabled={saving} />
          </label>
          <label>
            Phone number
            <input type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} disabled={saving} placeholder="+353 1 234 5678" />
          </label>
          <label>
            Place of birth
            <input value={placeOfBirth} onChange={(e) => setPlaceOfBirth(e.target.value)} disabled={saving} />
          </label>
          <label>
            Address
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} disabled={saving} rows={2} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Sending invite…" : "Send invite"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Deactivating = the person has left: record their last day and why, so it's
// on file later, then sign them out (set-employee-active).
function DeactivateEmployeeModal({
  employee,
  onClose,
  onDone,
}: {
  employee: AdminEmployee;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [leavingDate, setLeavingDate] = useState(() => toIsoDate(new Date()));
  const [leavingReason, setLeavingReason] = useState<LeavingReason | "">("");
  const [leavingNotes, setLeavingNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await setEmployeeActive(employee.id, false);
    } catch (err) {
      setError(errorMessage(err, "Couldn't deactivate the employee."));
      setSaving(false);
      return;
    }
    try {
      await saveLeavingDetails(employee.id, { leavingDate, leavingReason: leavingReason || null, leavingNotes });
      onDone(`${employee.fullName} was deactivated. Leaving date ${formatDate(leavingDate)} saved.`);
    } catch (err) {
      // They're already signed out; the date can be added later from Edit.
      onDone(`${employee.fullName} was deactivated, but the leaving date wasn't saved: ${errorMessage(err, "unknown error")} You can add it later with Edit.`);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Deactivate {employee.fullName}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <p className="muted">
            They&apos;ll be signed out immediately, any open attendance session will be clocked out, and they won&apos;t be able to sign back in
            until reactivated. Their attendance and leave history is kept.
          </p>
          <label>
            Leaving date
            <DateInput required value={leavingDate} min={employee.startDate ?? undefined} onChange={setLeavingDate} disabled={saving} />
            <small className="field-hint">Their last day of employment. It can be in the past, or a later date if they&apos;re finishing their notice.</small>
          </label>
          <label>
            Reason <span className="field-optional">optional</span>
            <select value={leavingReason} onChange={(e) => setLeavingReason(e.target.value as LeavingReason | "")} disabled={saving}>
              <option value="">Not specified</option>
              {Object.entries(LEAVING_REASONS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Notes <span className="field-optional">optional</span>
            <textarea value={leavingNotes} onChange={(e) => setLeavingNotes(e.target.value)} disabled={saving} rows={3} placeholder="e.g. notice given 01/11, P45 issued, eligible for rehire" />
            <small className="field-hint">Visible to HR and to the employee only.</small>
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving || !leavingDate}>{saving ? "Deactivating…" : "Deactivate"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditEmployeeModal({
  employee,
  onClose,
  onSaved,
}: {
  employee: AdminEmployee;
  onClose: () => void;
  onSaved: (employee: AdminEmployee) => void;
}) {
  const [firstName, setFirstName] = useState(employee.firstName);
  const [lastName, setLastName] = useState(employee.lastName);
  const [employeeCode, setEmployeeCode] = useState(employee.employeeCode);
  const [role, setRole] = useState(employee.role);
  const [teamId, setTeamId] = useState(employee.teamId ?? "");
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [attendanceLocationId, setAttendanceLocationId] = useState(employee.attendanceLocationId ?? "");
  const [attendanceLocations, setAttendanceLocations] = useState<AdminAttendanceLocation[]>([]);
  const [selfServiceAttendance, setSelfServiceAttendance] = useState(employee.selfServiceAttendance);
  const [phoneClockOut, setPhoneClockOut] = useState(employee.phoneClockOut);
  const [startDate, setStartDate] = useState(employee.startDate ?? "");
  const [ppsNumber, setPpsNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [leavingDate, setLeavingDate] = useState("");
  const [leavingReason, setLeavingReason] = useState<LeavingReason | "">("");
  const [leavingNotes, setLeavingNotes] = useState("");
  // Loaded leaving details; null until loaded, so a failed load never wipes them.
  const [originalLeaving, setOriginalLeaving] = useState<LeavingDetails | null>(null);
  // Sign-in email from auth.users: null while loading, "" if it couldn't be read.
  const [originalEmail, setOriginalEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [emailLoadError, setEmailLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listTeams()
      .then(setTeams)
      .catch(() => setTeams([]));
    listAttendanceLocations()
      .then(setAttendanceLocations)
      .catch(() => setAttendanceLocations([]));
    getEmployeeEmail(employee.id)
      .then((current) => {
        setOriginalEmail(current ?? "");
        setEmail(current ?? "");
      })
      .catch((err) => {
        setOriginalEmail("");
        setEmailLoadError(errorMessage(err, "Couldn't load the current email."));
      });
    getEmployeeDetails(employee.id)
      .then((details) => {
        setPpsNumber(details.ppsNumber ?? "");
        setDateOfBirth(details.dateOfBirth ?? "");
        setPhoneNumber(details.phoneNumber ?? "");
        setAddress(details.address ?? "");
        setPlaceOfBirth(details.placeOfBirth ?? "");
      })
      .catch(() => undefined);
    getLeavingDetails(employee.id)
      .then((details) => {
        setOriginalLeaving(details);
        setLeavingDate(details.leavingDate ?? "");
        setLeavingReason(details.leavingReason ?? "");
        setLeavingNotes(details.leavingNotes ?? "");
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee.id]);

  // Former employees, or anyone with a leaving date already (e.g. on notice).
  const showLeaving = !employee.active || !!originalLeaving?.leavingDate;
  const emailChanged = originalEmail !== null && !emailLoadError && email.trim().toLowerCase() !== originalEmail.toLowerCase();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (
      emailChanged &&
      !window.confirm(`Change ${employee.fullName}'s sign-in email to ${email.trim()}? They'll sign in with the new address from now on; their password stays the same.`)
    ) {
      return;
    }
    setSaving(true);
    try {
      if (emailChanged) {
        const saved = await updateEmployeeEmail(employee.id, email);
        setOriginalEmail(saved);
        setEmail(saved);
      }
      const updated = await updateEmployee({
        id: employee.id,
        firstName,
        lastName,
        employeeCode,
        role,
        teamId: teamId || null,
        attendanceLocationId: attendanceLocationId || null,
        selfServiceAttendance,
        phoneClockOut,
        startDate: startDate || undefined,
      });
      await upsertEmployeeDetails(employee.id, { ppsNumber, dateOfBirth, phoneNumber, address, placeOfBirth });
      if (
        showLeaving &&
        originalLeaving &&
        (leavingDate !== (originalLeaving.leavingDate ?? "") ||
          leavingReason !== (originalLeaving.leavingReason ?? "") ||
          leavingNotes !== (originalLeaving.leavingNotes ?? ""))
      ) {
        await saveLeavingDetails(employee.id, { leavingDate: leavingDate || null, leavingReason: leavingReason || null, leavingNotes });
      }
      onSaved(updated);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save changes."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Edit employee</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <h3 className="form-section">Employment</h3>
          <label>
            Name
            <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Surname
            <input required value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Work email
            <input
              type="email"
              required={!emailLoadError}
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={saving || originalEmail === null || !!emailLoadError}
              placeholder={originalEmail === null ? "Loading…" : undefined}
            />
            {emailLoadError ? (
              <small className="field-hint">{emailLoadError}</small>
            ) : (
              emailChanged && <small className="field-hint">They&apos;ll sign in with this address once you save.</small>
            )}
          </label>
          <label>
            Employee code
            <input required value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} disabled={saving} />
          </label>
          <label>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value)} disabled={saving}>
              <option value="employee">Employee</option>
              <option value="team_lead">Team lead</option>
              <option value="manager">Manager</option>
              <option value="hr_admin">HR admin</option>
              <option value="kiosk">Kiosk</option>
            </select>
          </label>
          <label>
            Team
            <select value={teamId} onChange={(e) => setTeamId(e.target.value)} disabled={saving}>
              <option value="">No team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <label>
            Start date
            <DateInput required value={startDate} onChange={setStartDate} disabled={saving} />
            <small className="field-hint">Leave accrues from this date.</small>
          </label>
          <label>
            Attendance location <span className="field-optional">optional</span>
            <select value={attendanceLocationId} onChange={(e) => setAttendanceLocationId(e.target.value)} disabled={saving}>
              <option value="">Unassigned</option>
              {attendanceLocations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <small className="field-hint">Needed for &quot;office&quot; clock-in from the app.</small>
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={selfServiceAttendance} onChange={(e) => setSelfServiceAttendance(e.target.checked)} disabled={saving} />
            <span>
              Allow self-service clock-in (skip the kiosk)
              <small className="field-hint">Off by default — everyone else clocks in at the shared kiosk.</small>
            </span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={phoneClockOut || selfServiceAttendance}
              onChange={(e) => setPhoneClockOut(e.target.checked)}
              disabled={saving || selfServiceAttendance}
            />
            <span>
              Allow clock-out from the app
              <small className="field-hint">
                Clock in at the kiosk, clock out from their phone, for drivers back after hours or staff who finish when the office is locked.
                Their location is saved with the clock-out for review.
              </small>
            </span>
          </label>
          <h3 className="form-section">Personal details</h3>
          <label>
            PPS number
            <input value={ppsNumber} onChange={(e) => setPpsNumber(e.target.value)} disabled={saving} placeholder="1234567A" />
          </label>
          <label>
            Date of birth
            <DateInput value={dateOfBirth} onChange={setDateOfBirth} disabled={saving} />
          </label>
          <label>
            Phone number
            <input type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} disabled={saving} placeholder="+353 1 234 5678" />
          </label>
          <label>
            Place of birth
            <input value={placeOfBirth} onChange={(e) => setPlaceOfBirth(e.target.value)} disabled={saving} />
          </label>
          <label>
            Address
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} disabled={saving} rows={2} />
          </label>
          {showLeaving && (
            <>
              <h3 className="form-section">Leaving</h3>
              <label>
                Leaving date
                <DateInput value={leavingDate} min={startDate || undefined} onChange={setLeavingDate} disabled={saving || !originalLeaving} />
                <small className="field-hint">Their last day of employment.</small>
              </label>
              <label>
                Reason <span className="field-optional">optional</span>
                <select value={leavingReason} onChange={(e) => setLeavingReason(e.target.value as LeavingReason | "")} disabled={saving || !originalLeaving}>
                  <option value="">Not specified</option>
                  {Object.entries(LEAVING_REASONS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label>
                Leaving notes <span className="field-optional">optional</span>
                <textarea value={leavingNotes} onChange={(e) => setLeavingNotes(e.target.value)} disabled={saving || !originalLeaving} rows={2} />
              </label>
            </>
          )}
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Teams({ setNotice }: NoticeProps) {
  const [teams, setTeams] = useState<AdminTeam[] | null>(null);
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminTeam | "new" | null>(null);
  const [search, setSearch] = useState("");

  function load() {
    Promise.all([listTeams(), listEmployees()])
      .then(([teamRows, employeeRows]) => {
        setTeams(teamRows);
        setEmployees(employeeRows);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load teams.")));
  }

  useEffect(() => {
    load();
  }, []);

  const memberCounts = employees.filter((e) => e.active).reduce<Record<string, number>>((acc, e) => {
    if (e.teamId) acc[e.teamId] = (acc[e.teamId] ?? 0) + 1;
    return acc;
  }, {});
  const searching = search.trim().length > 0;

  return (
    <>
      <Toolbar action="Create team" onAction={() => setEditing("new")} search={search} onSearch={setSearch} searchPlaceholder="Search teams, leads or managers" />
      {editing && teams && (
        <TeamModal
          team={editing === "new" ? null : editing}
          teams={teams}
          onClose={() => setEditing(null)}
          onSaved={(team, created) => {
            setEditing(null);
            setNotice(created ? `Team "${team.name}" created.` : `Team "${team.name}" was updated.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !teams ? (
        <LoadingPanel />
      ) : teams.length === 0 ? (
        <EmptyPanel icon="users" title="No teams yet" note="Create a team and assign a manager so employees can be added to it." />
      ) : (
        <section className="panel">
          <div className="table-head cols-5"><b>Team</b><b>Team leads</b><b>Manager</b><b>Members</b><b className="actions-head">Actions</b></div>
          {teamTree(teams)
            .filter(({ team }) => matchesSearch(search, team.name, team.managerName, ...team.leads.map((l) => l.fullName)))
            .map(({ team, depth }) => {
              const parent = teams.find((t) => t.id === team.parentTeamId);
              const subTeams = teamWithSubTeams(team.id, teams);
              const totalMembers = Array.from(subTeams).reduce((sum, id) => sum + (memberCounts[id] ?? 0), 0);
              return (
                <div className="table-row cols-5" key={team.id}>
                  <span style={{ paddingLeft: searching ? 0 : depth * 18 }}>
                    {depth > 0 && !searching && <span className="muted">└ </span>}
                    {team.name}
                    {parent && searching && <em className="asset-sub">under {parent.name}</em>}
                  </span>
                  <span>{team.leads.length ? team.leads.map((l) => l.fullName).join(", ") : <span className="pill">No lead</span>}</span>
                  <span>
                    {team.managerName ?? (parent?.managerName ? <span className="muted">{parent.managerName} (from {parent.name})</span> : <span className="pill pending">No manager</span>)}
                  </span>
                  <span>
                    {memberCounts[team.id] ?? 0}
                    {subTeams.size > 1 && <em className="asset-sub">{totalMembers} incl. sub-teams</em>}
                  </span>
                  <span className="row-actions">
                    <button className="icon-action" onClick={() => setEditing(team)} aria-label={`Edit ${team.name}`}>
                      <Icon name="edit" size={15} />
                    </button>
                  </span>
                </div>
              );
            })}
        </section>
      )}
    </>
  );
}

function TeamModal({
  team,
  teams,
  onClose,
  onSaved,
}: {
  team: AdminTeam | null;
  teams: AdminTeam[];
  onClose: () => void;
  onSaved: (team: AdminTeam, created: boolean) => void;
}) {
  const [name, setName] = useState(team?.name ?? "");
  const [managerId, setManagerId] = useState(team?.managerId ?? "");
  const [parentTeamId, setParentTeamId] = useState(team?.parentTeamId ?? "");
  const [leadIds, setLeadIds] = useState<string[]>(team?.leads.map((l) => l.id) ?? []);
  const [managers, setManagers] = useState<AdminManagerOption[]>([]);
  const [leadCandidates, setLeadCandidates] = useState<AdminManagerOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listManagers()
      .then(setManagers)
      .catch(() => setManagers([]));
    listTeamLeadCandidates()
      .then(setLeadCandidates)
      .catch(() => setLeadCandidates([]));
  }, []);

  // A team can't sit under itself or one of its own sub-teams.
  const blockedParents = team ? teamWithSubTeams(team.id, teams) : new Set<string>();
  const parent = teams.find((t) => t.id === parentTeamId);

  function toggleLead(id: string) {
    setLeadIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (managerId && leadIds.includes(managerId)) {
      setError("The manager can't also be a lead of the same team — a manager can't override their own decisions.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const input = { name, managerId: managerId || null, parentTeamId: parentTeamId || null, leadIds };
      const saved = team ? await updateTeam(team.id, input) : await createTeam(input);
      onSaved(saved, !team);
    } catch (err) {
      setError(errorMessage(err, team ? "Couldn't save changes." : "Couldn't create the team."));
    } finally {
      setSaving(false);
    }
  }

  // Show current leads even if their role changed since, so they can be removed.
  const leadOptions = [...leadCandidates, ...(team?.leads ?? []).filter((l) => !leadCandidates.some((c) => c.id === l.id))];

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{team ? "Edit team" : "Create team"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">
          Team leads handle this team day to day. The manager sits above them, can reverse a lead&apos;s leave decision, and also supervises any
          sub-teams.
        </p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Team name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Sits under <span className="field-optional">optional</span>
            <select value={parentTeamId} onChange={(e) => setParentTeamId(e.target.value)} disabled={saving}>
              <option value="">Top level</option>
              {teamTree(teams)
                .filter(({ team: t }) => !blockedParents.has(t.id))
                .map(({ team: t, depth }) => (
                  <option key={t.id} value={t.id}>{"  ".repeat(depth)}{t.name}</option>
                ))}
            </select>
          </label>
          <label>
            Manager
            <select value={managerId} onChange={(e) => setManagerId(e.target.value)} disabled={saving}>
              <option value="">{parent?.managerName ? `None of its own (${parent.managerName} via ${parent.name})` : "Assign later"}</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.fullName}</option>
              ))}
            </select>
          </label>
          <fieldset className="lead-picker">
            <legend>Team leads <span className="field-optional">any number</span></legend>
            {leadOptions.length === 0 ? (
              <p className="muted small">No one has the team lead role yet. Set it on the employee first.</p>
            ) : (
              leadOptions.map((m) => (
                <label key={m.id} className="checkbox-row">
                  <input type="checkbox" checked={leadIds.includes(m.id)} onChange={() => toggleLead(m.id)} disabled={saving} />
                  <span>{m.fullName}</span>
                </label>
              ))
            )}
          </fieldset>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>
              {saving ? (team ? "Saving…" : "Creating…") : team ? "Save changes" : "Create team"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -- Team filter / sort shared by Attendance and Timesheets --

type TeamSort = "name" | "team";

const NO_TEAM = "No team";

function TeamControls({
  teams,
  team,
  onTeam,
  sort,
  onSort,
  sortOptions = [
    ["name", "Sort by name"],
    ["team", "Sort by team"],
  ],
}: {
  teams: AdminTeam[];
  team: string;
  onTeam: (teamId: string) => void;
  sort: string;
  onSort: (sort: string) => void;
  sortOptions?: Array<[string, string]>;
}) {
  return (
    <>
      <select className="team-select" value={team} onChange={(e) => onTeam(e.target.value)} aria-label="Filter by team">
        <option value="">All teams</option>
        <TeamFilterOptions teams={teams} />
        <option value="none">{NO_TEAM}</option>
      </select>
      <select className="team-select" value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort">
        {sortOptions.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </>
  );
}

// Options for a team filter: parents first with sub-teams indented beneath.
// Choosing a parent team also matches everyone in its sub-teams.
function TeamFilterOptions({ teams }: { teams: AdminTeam[] }) {
  return (
    <>
      {teamTree(teams).map(({ team, depth }) => (
        <option key={team.id} value={team.id}>
          {"\u00a0\u00a0\u00a0".repeat(depth)}
          {team.name}
          {teams.some((t) => t.parentTeamId === team.id) ? " (all)" : ""}
        </option>
      ))}
    </>
  );
}

function matchesTeam(filter: string, teamId: string | null | undefined, teams: AdminTeam[]) {
  if (!filter) return true;
  if (filter === "none") return !teamId;
  return !!teamId && teamWithSubTeams(filter, teams).has(teamId);
}

// Team A-Z (no team last), then the given tiebreak.
function compareTeams(a: string | null | undefined, b: string | null | undefined) {
  return (a ?? "￿").localeCompare(b ?? "￿");
}

// When sorted by team, a header row starts each team's block.
function TeamGroupRow({ name, count }: { name: string | null | undefined; count: number }) {
  return (
    <div className="team-group-row">
      <b>{name ?? NO_TEAM}</b>
      <span>{count}</span>
    </div>
  );
}

function teamCounts<T>(rows: T[], teamOf: (row: T) => string | null | undefined) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = teamOf(row) ?? NO_TEAM;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

type AttendanceSort = "clock_in" | "name" | "team";

function attendanceRangePresets(today: string): Array<[string, string, string]> {
  const [y, m] = today.split("-").map(Number);
  const monthStart = toIsoDate(new Date(y, m - 1, 1));
  const lastMonthStart = toIsoDate(new Date(y, m - 2, 1));
  const lastMonthEnd = toIsoDate(new Date(y, m - 1, 0));
  const thisWeek = weekStart(today);
  return [
    ["Today", today, today],
    ["Yesterday", addDays(today, -1), addDays(today, -1)],
    ["This week", thisWeek, today],
    ["Last week", addDays(thisWeek, -7), addDays(thisWeek, -1)],
    ["This month", monthStart, today],
    ["Last month", lastMonthStart, lastMonthEnd],
  ];
}

// HR and managers can record attendance on someone's behalf (managers only for
// their own reports -- enforced by record_attendance_event_at). Team leads see
// the report but don't get the form.
function Attendance({ setNotice, canRecord, currentUserId }: NoticeProps & { canRecord: boolean; currentUserId: string }) {
  const today = toIsoDate(new Date());
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  // Which preset button was clicked. Tracked explicitly because some presets
  // can cover the same dates (on a Monday "Today" and "This week" are both
  // just today), so matching on dates alone would highlight both.
  const [preset, setPreset] = useState<string | null>("Today");
  const [rows, setRows] = useState<AdminAttendanceSession[] | null>(null);
  const [employees, setEmployees] = useState<Map<string, AdminEmployee>>(new Map());
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [teamFilter, setTeamFilter] = useState("");
  const [sort, setSort] = useState<AttendanceSort>("clock_in");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const singleDay = fromDate === toDate;
  const includesToday = fromDate <= today && toDate >= today;

  function load() {
    setRows(null);
    setError(null);
    listAttendanceSessions(fromDate, toDate)
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load attendance.")));
  }

  useEffect(() => {
    Promise.all([listEmployees(), listTeams()])
      .then(([e, t]) => {
        setEmployees(new Map(e.map((x) => [x.id, x])));
        setTeams(t);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  const teamOf = (row: AdminAttendanceSession) => employees.get(row.employeeId)?.teamName ?? null;
  const visible = (rows ?? [])
    .filter((r) => matchesTeam(teamFilter, employees.get(r.employeeId)?.teamId, teams) && matchesSearch(search, r.employeeName, r.employeeCode))
    .sort((a, b) => {
      const byClockIn = a.workDate.localeCompare(b.workDate) || (a.clockedInAt ?? "").localeCompare(b.clockedInAt ?? "");
      if (sort === "name") return a.employeeName.localeCompare(b.employeeName) || byClockIn;
      if (sort === "team") return compareTeams(teamOf(a), teamOf(b)) || a.employeeName.localeCompare(b.employeeName) || byClockIn;
      return byClockIn;
    });
  const counts = sort === "team" ? teamCounts(visible, teamOf) : null;

  const working = visible.filter((r) => r.state === "working" || r.state === "on_break" || r.state === "on_lunch").length;
  const complete = visible.filter((r) => r.state === "complete").length;
  const people = new Set(visible.map((r) => r.employeeId)).size;
  const rangeLabel = singleDay ? (fromDate === today ? "Today" : formatDate(fromDate)) : `${formatDate(fromDate)} – ${formatDate(toDate)}`;

  async function handleExport() {
    if (visible.length === 0) {
      setNotice("No attendance records to export for this range.");
      return;
    }
    setExporting(true);
    try {
      const nameOf = await loadExportNames();
      downloadCsv(
        `attendance-${fromDate}${singleDay ? "" : `-to-${toDate}`}.csv`,
        [
          "Date", "Name", "Surname", "Employee code", "Team", "Clock in",
          "Break start", "Break end", "Break minutes", "Lunch start", "Lunch end", "Lunch minutes", "Total break minutes",
          "Clock out", "Status",
        ],
        visible.map((row) => {
          // Local hours:minutes, not the raw UTC timestamp with microseconds.
          const time = (value: string | null) => (value ? formatTime(value) : "");
          const breakMinutes = Math.round(spanHours(row.firstBreakStartedAt, row.firstBreakEndedAt) * 60);
          const lunchMinutes = Math.round(spanHours(row.lunchStartedAt, row.lunchEndedAt) * 60);
          return [
            formatCsvDate(row.workDate),
            ...nameOf(row.employeeId, row.employeeName),
            row.employeeCode,
            teamOf(row) ?? "",
            time(row.clockedInAt),
            time(row.firstBreakStartedAt),
            time(row.firstBreakEndedAt),
            row.firstBreakEndedAt ? String(breakMinutes) : "",
            time(row.lunchStartedAt),
            time(row.lunchEndedAt),
            row.lunchEndedAt ? String(lunchMinutes) : "",
            String(breakMinutes + lunchMinutes),
            time(row.clockedOutAt),
            // Plain words: the on-screen labels carry emoji, which Excel can garble.
            { not_started: "Not started", working: "Working", on_break: "On break", on_lunch: "On lunch", complete: "Clocked out" }[row.state] ?? row.state,
          ];
        }),
      );
    } finally {
      setExporting(false);
    }
  }

  let previousTeam: string | null | undefined;
  return (
    <>
      <Toolbar
        action={canRecord ? "Record attendance" : "Review exceptions"}
        onAction={() =>
          canRecord
            ? setShowRecordModal(true)
            : setNotice("Attendance exceptions are drawn from attendance_sessions and attendance_events.")
        }
        onExport={handleExport}
        exporting={exporting}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search employee"
      />
      {showRecordModal && (
        <RecordAttendanceModal
          currentUserId={currentUserId}
          defaultDate={singleDay ? fromDate : today}
          onClose={() => setShowRecordModal(false)}
          onRecorded={(employeeName, workDate) => {
            setShowRecordModal(false);
            setNotice(`Attendance recorded for ${employeeName}${workDate === today ? "" : ` on ${formatDate(workDate)}`}.`);
            // Jump to the day that was recorded so the change is visible.
            if (workDate < fromDate || workDate > toDate) {
              setPreset(null);
              setFromDate(workDate);
              setToDate(workDate);
            } else {
              load();
            }
          }}
        />
      )}
      <div className="timesheet-range">
        <label>
          From
          <DateInput
            value={fromDate}
            max={toDate}
            onChange={(value) => {
              setPreset(null);
              setFromDate(value);
            }}
          />
        </label>
        <label>
          To
          <DateInput
            value={toDate}
            min={fromDate}
            onChange={(value) => {
              setPreset(null);
              setToDate(value);
            }}
          />
        </label>
        <div className="range-presets">
          {attendanceRangePresets(today).map(([label, from, to], _i, presets) => {
            // The clicked preset wins; dates typed by hand light up the first
            // preset they match, so only one button is ever highlighted.
            const matches = ([, f, t]: [string, string, string]) => f === fromDate && t === toDate;
            const clicked = presets.find(([l]) => l === preset);
            const activeLabel = clicked && matches(clicked) ? clicked[0] : presets.find(matches)?.[0];
            return (
            <button
              key={label}
              type="button"
              className={`outline-button${label === activeLabel ? " active" : ""}`}
              onClick={() => {
                setPreset(label);
                setFromDate(from);
                setToDate(to);
              }}
            >
              {label}
            </button>
            );
          })}
        </div>
      </div>
      <div className="list-controls">
        <TeamControls
          teams={teams}
          team={teamFilter}
          onTeam={setTeamFilter}
          sort={sort}
          onSort={(v) => setSort(v as AttendanceSort)}
          sortOptions={[
            ["clock_in", singleDay ? "Sort by clock-in" : "Sort by date"],
            ["name", "Sort by name"],
            ["team", "Sort by team"],
          ]}
        />
      </div>
      <div className="admin-stats">
        {includesToday ? (
          <Stat label="Currently working" value={String(working)} note="Live sessions" />
        ) : (
          <Stat label="People" value={String(people)} note="Clocked in during this period" />
        )}
        <Stat label="Work completed" value={String(complete)} note={rangeLabel} />
        <Stat label="Total sessions" value={String(visible.length)} note={rangeLabel} />
      </div>
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        <EmptyPanel
          icon="clock"
          title={rows.length === 0 ? (singleDay && fromDate === today ? "No attendance yet today" : "No attendance in this period") : "No one matches these filters"}
          note={rows.length === 0 ? "Records appear as employees clock in. Pick another date range to look back." : "Try another team or clear the search."}
        />
      ) : (
        <section className="panel">
          <div className="panel-title"><h2>Attendance records</h2><span className="filter">{rangeLabel}</span></div>
          <div className={`table-head attendance-cols${singleDay ? "" : " with-date"}`}>
            <b>Employee</b>{!singleDay && <b>Date</b>}<b>Team</b><b>Clock in</b><b>Break</b><b>Lunch</b><b>Clock out</b><b>Status</b>
          </div>
          {visible.map((row) => {
            const team = teamOf(row);
            const header = counts && (previousTeam === undefined || team !== previousTeam) ? <TeamGroupRow name={team} count={counts.get(team ?? NO_TEAM) ?? 0} /> : null;
            previousTeam = team;
            return (
              <Fragment key={row.id}>
                {header}
                <div className={`table-row attendance-cols${singleDay ? "" : " with-date"}`}>
                  <span>{row.employeeName}</span>
                  {!singleDay && <span>{formatDate(row.workDate)}</span>}
                  <span className="muted">{team ?? "—"}</span>
                  <span>{row.clockedInAt ? formatTime(row.clockedInAt) : "--:--"}</span>
                  <BreakSpanCell start={row.firstBreakStartedAt} end={row.firstBreakEndedAt} live={row.state === "on_break"} liveLabel="On break" />
                  <BreakSpanCell start={row.lunchStartedAt} end={row.lunchEndedAt} live={row.state === "on_lunch"} liveLabel="At lunch" />
                  <span>{row.clockedOutAt ? formatTime(row.clockedOutAt) : "--:--"}</span>
                  <span className="row-actions">
                    <span className={`pill ${row.state === "complete" ? "success" : row.state === "not_started" ? "" : "pending"}`}>{stateLabel(row.state)}</span>
                    {row.locationStatus === "out_of_range" && <span className="pill danger">Off-site</span>}
                    {row.locationStatus === "unavailable" && <span className="pill pending">Unverified</span>}
                  </span>
                </div>
              </Fragment>
            );
          })}
        </section>
      )}
    </>
  );
}

// Break/lunch out and back in on one line, with how long it took underneath.
// A break still running shows when it started and that the person is still out.
function BreakSpanCell({ start, end, live, liveLabel }: { start: string | null; end: string | null; live: boolean; liveLabel: string }) {
  if (!start) return <span className="muted">—</span>;
  return (
    <span className="break-span">
      <span>{formatTime(start)} – {end ? formatTime(end) : "--:--"}</span>
      {end ? (
        <small className="muted">{formatDurationHours(spanHours(start, end))}</small>
      ) : (
        <small className={live ? "break-live" : "muted"}>{live ? liveLabel : "Not ended"}</small>
      )}
    </span>
  );
}

const attendanceEventOptions: Array<[AttendanceEventType, string]> = [
  ["clock_in", "🟢 Clock in"],
  ["clock_out", "🔴 Clock out"],
  ["break_start", "☕ First break start"],
  ["break_end", "▶️ First break end"],
  ["lunch_start", "🍽️ Lunch start"],
  ["lunch_end", "▶️ Lunch end"],
];

function currentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function RecordAttendanceModal({
  currentUserId,
  defaultDate,
  onClose,
  onRecorded,
}: {
  currentUserId: string;
  defaultDate: string;
  onClose: () => void;
  onRecorded: (employeeName: string, workDate: string) => void;
}) {
  const today = toIsoDate(new Date());
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [eventType, setEventType] = useState<AttendanceEventType>("clock_in");
  const [workDate, setWorkDate] = useState(defaultDate > today ? today : defaultDate);
  const [time, setTime] = useState(currentTimeHHMM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // RLS already limits a manager's list to the people they supervise; drop
    // their own row, since nobody records attendance for themselves here.
    listEmployees()
      .then((data) => setEmployees(data.filter((e) => e.active && e.id !== currentUserId)))
      .catch(() => setEmployees([]));
  }, [currentUserId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setError("Choose an employee.");
      return;
    }
    if (!workDate || !time) {
      setError("Choose a date and time.");
      return;
    }
    // Local date + time as picked, sent as an absolute instant.
    const occurredAt = new Date(`${workDate}T${time}`);
    if (Number.isNaN(occurredAt.getTime())) {
      setError("Enter a valid date and time.");
      return;
    }
    if (occurredAt.getTime() > Date.now() + 60_000) {
      setError("You can't record attendance in the future.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await recordAttendanceAt({
        employeeId,
        eventType,
        workDate,
        occurredAt: occurredAt.toISOString(),
        idempotencyKey: crypto.randomUUID(),
      });
      const employee = employees.find((e) => e.id === employeeId);
      onRecorded(employee?.fullName ?? "employee", workDate);
    } catch (err) {
      setError(errorMessage(err, "Couldn't record attendance."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Record attendance</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">Records the event at the date and time you choose — use it for a missed clock-in or a forgotten clock-out. Events for a day must be entered in order.</p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Employee
            <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={saving}>
              <option value="">Select an employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.fullName}</option>
              ))}
            </select>
          </label>
          <label>
            Action
            <select value={eventType} onChange={(e) => setEventType(e.target.value as AttendanceEventType)} disabled={saving}>
              {attendanceEventOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <DateInput required value={workDate} max={today} onChange={setWorkDate} disabled={saving} />
          </label>
          <label>
            Time
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} disabled={saving} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Recording…" : "Record"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Only counts spans that both started *and* ended. A break still running is
// deliberately excluded, so hours after breaks + break + lunch always
// reconciles against the clock-in/out span (see timesheetDay).
function spanHours(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / 3600000);
}

function breakHours(row: AdminTimesheetRow): number {
  return spanHours(row.firstBreakStartedAt, row.firstBreakEndedAt);
}

function lunchHours(row: AdminTimesheetRow): number {
  return spanHours(row.lunchStartedAt, row.lunchEndedAt);
}

// One attendance day, split the way the timesheet shows it. A past day with no
// clock-out can't be measured -- counting it up to "now" would add days of
// hours -- so it counts as zero and is flagged. Today's open shift counts up
// to now.
interface TimesheetDay {
  // Clock-in to clock-out.
  totalHours: number;
  breakHours: number;
  lunchHours: number;
  // Total minus the first break and lunch.
  netHours: number;
  missingClockOut: boolean;
}

function timesheetDay(row: AdminTimesheetRow, today: string): TimesheetDay {
  const firstBreak = breakHours(row);
  const lunch = lunchHours(row);
  const missingClockOut = Boolean(row.clockedInAt) && !row.clockedOutAt && row.workDate < today;
  const totalHours = missingClockOut ? 0 : spanHours(row.clockedInAt, row.clockedOutAt ?? new Date().toISOString());
  return { totalHours, breakHours: firstBreak, lunchHours: lunch, netHours: Math.max(0, totalHours - firstBreak - lunch), missingClockOut };
}

// Breaks are usually minutes, not hours, so "17m" reads better than "0.3h".
function formatDurationHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes <= 0) return "—";
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

// "13:00 – 13:15 (15m)"; an unfinished break shows as such.
function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return "—";
  if (!end) return `${formatTime(start)} – not ended`;
  return `${formatTime(start)} – ${formatTime(end)} (${formatDurationHours(spanHours(start, end))})`;
}

interface EmployeeTimesheetSummary {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  days: number;
  totalHours: number;
  breakHours: number;
  lunchHours: number;
  netHours: number;
  missingClockOuts: number;
  rows: AdminTimesheetRow[];
}

function Timesheets({ setNotice }: NoticeProps) {
  const now = new Date();
  const today = toIsoDate(now);
  const [startDate, setStartDate] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => now.toISOString().slice(0, 10));
  const [rows, setRows] = useState<AdminTimesheetRow[] | null>(null);
  // Published roster for the range; empty when the roster isn't used.
  const [roster, setRoster] = useState<RosterShift[]>([]);
  const [names, setNames] = useState<Map<string, { name: string; code: string; teamId: string | null; teamName: string | null; active: boolean }>>(new Map());
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [teamFilter, setTeamFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<TeamSort>("name");
  // Days left today in the current leave year, keyed by employee then leave type.
  // Not tied to the date range: it's always the live balance.
  const [leaveLeft, setLeaveLeft] = useState<Map<string, Map<string, number>>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  // Employee whose day-by-day breakdown is open.
  const [expanded, setExpanded] = useState<string | null>(null);

  function load() {
    setRows(null);
    Promise.all([
      listTimesheet(startDate, endDate),
      listRosterShifts(startDate, endDate, { publishedOnly: true }).catch(() => [] as RosterShift[]),
      listEmployees().catch(() => [] as AdminEmployee[]),
      // Balances are extra context; the timesheet still works without them.
      listLeaveBalances().catch(() => [] as AdminLeaveBalance[]),
      listTeams().catch(() => [] as AdminTeam[]),
    ])
      .then(([sheet, shifts, employees, balances, teamList]) => {
        setRoster(shifts);
        setTeams(teamList);
        setNames(new Map(employees.map((e) => [e.id, { name: e.fullName, code: e.employeeCode, teamId: e.teamId, teamName: e.teamName, active: e.active }])));
        const left = new Map<string, Map<string, number>>();
        for (const b of balances) {
          const byType = left.get(b.employeeId) ?? new Map<string, number>();
          byType.set(b.leaveType, b.earned - b.used);
          left.set(b.employeeId, byType);
        }
        setLeaveLeft(left);
        setRows(sheet);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load the timesheet.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  // Team filter + search, applied to everything below: the table, the totals,
  // both exports and Print / PDF. The fallbacks cover a failed employee-list
  // load, where the timesheet row still carries the name and code.
  const inView = (employeeId: string, fallbackName?: string, fallbackCode?: string) => {
    const who = names.get(employeeId);
    return (
      matchesTeam(teamFilter, who?.teamId, teams) &&
      matchesSearch(search, who?.name ?? fallbackName, who?.code ?? fallbackCode, who?.teamName)
    );
  };
  const teamOf = (employeeId: string) => names.get(employeeId)?.teamName ?? null;
  const sheetRows = rows?.filter((r) => inView(r.employeeId, r.employeeName, r.employeeCode)) ?? null;
  // Former employees only appear for the days they actually worked: their
  // clock-ins are working-time records that must stay on the report, but
  // roster shifts after their last day in the range aren't no-shows -- they'd
  // left. Someone who left before the range doesn't appear at all.
  const isFormer = (employeeId: string) => names.get(employeeId)?.active === false;
  const lastWorked = new Map<string, string>();
  for (const r of sheetRows ?? []) {
    if (isFormer(r.employeeId) && r.workDate > (lastWorked.get(r.employeeId) ?? "")) lastWorked.set(r.employeeId, r.workDate);
  }
  const rosterShifts = roster.filter(
    (s) => inView(s.employeeId) && (!isFormer(s.employeeId) || s.shiftDate <= (lastWorked.get(s.employeeId) ?? "")),
  );

  const summaries: EmployeeTimesheetSummary[] = [];
  if (sheetRows) {
    const byEmployee = new Map<string, EmployeeTimesheetSummary>();
    for (const row of sheetRows) {
      const day = timesheetDay(row, today);
      const summary = byEmployee.get(row.employeeId) ?? {
        employeeId: row.employeeId,
        employeeName: row.employeeName,
        employeeCode: row.employeeCode,
        days: 0,
        totalHours: 0,
        breakHours: 0,
        lunchHours: 0,
        netHours: 0,
        missingClockOuts: 0,
        rows: [],
      };
      summary.days += 1;
      summary.totalHours += day.totalHours;
      summary.breakHours += day.breakHours;
      summary.lunchHours += day.lunchHours;
      summary.netHours += day.netHours;
      if (day.missingClockOut) summary.missingClockOuts += 1;
      summary.rows.push(row);
      byEmployee.set(row.employeeId, summary);
    }
    // Rostered people who never clocked in still need a row, or no-shows vanish.
    for (const shift of rosterShifts) {
      if (!byEmployee.has(shift.employeeId)) {
        const who = names.get(shift.employeeId);
        byEmployee.set(shift.employeeId, {
          employeeId: shift.employeeId,
          employeeName: who?.name ?? "Unknown",
          employeeCode: who?.code ?? "",
          days: 0,
          totalHours: 0,
          breakHours: 0,
          lunchHours: 0,
          netHours: 0,
          missingClockOuts: 0,
          rows: [],
        });
      }
    }
    for (const summary of byEmployee.values()) summary.rows.sort((a, b) => a.workDate.localeCompare(b.workDate));
    summaries.push(
      ...Array.from(byEmployee.values()).sort(
        (a, b) => (sort === "team" ? compareTeams(teamOf(a.employeeId), teamOf(b.employeeId)) : 0) || a.employeeName.localeCompare(b.employeeName),
      ),
    );
  }
  const groupCounts = sort === "team" ? teamCounts(summaries, (s) => teamOf(s.employeeId)) : null;
  let previousTeam: string | null | undefined;
  function groupHeader(employeeId: string) {
    if (!groupCounts) return null;
    const team = teamOf(employeeId);
    const header = previousTeam === undefined || team !== previousTeam ? <TeamGroupRow name={team} count={groupCounts.get(team ?? NO_TEAM) ?? 0} /> : null;
    previousTeam = team;
    return header;
  }
  const rosterMatches = sheetRows
    ? matchShiftsToAttendance(rosterShifts, sheetRows.map((r) => ({ employeeId: r.employeeId, clockedInAt: r.clockedInAt })))
    : [];
  const rosterStats = new Map<string, { scheduled: number; late: number; noShows: number }>();
  for (const m of rosterMatches) {
    const entry = rosterStats.get(m.shift.employeeId) ?? { scheduled: 0, late: 0, noShows: 0 };
    entry.scheduled += shiftHours(m.shift);
    if (m.status === "late") entry.late += 1;
    if (m.status === "no_show") entry.noShows += 1;
    rosterStats.set(m.shift.employeeId, entry);
  }
  const noShowsOf = (employeeId: string) => rosterMatches.filter((m) => m.status === "no_show" && m.shift.employeeId === employeeId).map((m) => m.shift);
  const usesRoster = roster.length > 0;
  const totalScheduled = rosterMatches.reduce((sum, m) => sum + shiftHours(m.shift), 0);
  const totalLate = rosterMatches.filter((m) => m.status === "late").length;
  const totalNoShows = rosterMatches.filter((m) => m.status === "no_show").length;
  const totalHours = summaries.reduce((sum, s) => sum + s.totalHours, 0);
  const totalBreaks = summaries.reduce((sum, s) => sum + s.breakHours + s.lunchHours, 0);
  const totalNetHours = summaries.reduce((sum, s) => sum + s.netHours, 0);
  const totalMissingClockOuts = summaries.reduce((sum, s) => sum + s.missingClockOuts, 0);

  function daysLeft(employeeId: string, leaveType: "annual" | "medical"): number | null {
    return leaveLeft.get(employeeId)?.get(leaveType) ?? null;
  }
  function formatDaysLeft(employeeId: string, leaveType: "annual" | "medical") {
    const left = daysLeft(employeeId, leaveType);
    return left === null ? "—" : formatLeaveDays(left);
  }

  const hours2 = (hours: number) => Math.round(hours * 100) / 100;

  // Horizontal: one row per person with the days running across -- for each
  // date in the range clock in, clock out, break minutes and hours after
  // breaks -- then the period totals.
  function exportHorizontal(nameOf: Awaited<ReturnType<typeof loadExportNames>>) {
    const dates: string[] = [];
    for (let d = startDate; d <= endDate; d = addDays(d, 1)) dates.push(d);
    const header = [
      "Name", "Surname", "Employee code", "Team",
      ...dates.flatMap((d) => {
        const label = formatDate(d);
        return [`${label} In`, `${label} Out`, `${label} Break minutes`, `${label} Hours after breaks`];
      }),
      "Days worked", "Total hours", "Total break minutes", "Hours after breaks", "Days without clock-out",
    ];
    const csvRows = summaries.map((s) => {
      const byDate = new Map(s.rows.map((r) => [r.workDate, r]));
      const noShowDates = new Set(noShowsOf(s.employeeId).map((shift) => shift.shiftDate));
      return [
        ...nameOf(s.employeeId, s.employeeName),
        s.employeeCode,
        teamOf(s.employeeId) ?? "",
        ...dates.flatMap((d): Array<string | number> => {
          const row = byDate.get(d);
          if (!row) return noShowDates.has(d) ? ["No-show", "", "", ""] : ["", "", "", ""];
          const day = timesheetDay(row, today);
          return [
            row.clockedInAt ? formatTime(row.clockedInAt) : "",
            row.clockedOutAt ? formatTime(row.clockedOutAt) : day.missingClockOut ? "No clock-out" : "Still working",
            Math.round((day.breakHours + day.lunchHours) * 60),
            hours2(day.netHours),
          ];
        }),
        s.days,
        hours2(s.totalHours),
        Math.round((s.breakHours + s.lunchHours) * 60),
        hours2(s.netHours),
        s.missingClockOuts,
      ];
    });
    downloadCsv(`timesheet-${startDate}-to-${endDate}-horizontal.csv`, header, csvRows);
  }

  // Vertical: one line per day (start, end and both breaks), then a total line
  // per person, ready to hand to payroll.
  async function handleExport(layout: "vertical" | "horizontal") {
    if (!sheetRows || summaries.length === 0) {
      setNotice("No timesheet records to export for this range.");
      return;
    }
    setExporting(true);
    try {
      const nameOf = await loadExportNames();
      if (layout === "horizontal") {
        exportHorizontal(nameOf);
        return;
      }
      const csvRows: Array<Array<string | number>> = [];
      for (const s of summaries) {
        const person = [...nameOf(s.employeeId, s.employeeName), s.employeeCode, teamOf(s.employeeId) ?? ""];
        const entries = [
          ...s.rows.map((row) => ({ date: row.workDate, row })),
          ...noShowsOf(s.employeeId).map((shift) => ({ date: shift.shiftDate, shift })),
        ].sort((a, b) => a.date.localeCompare(b.date));
        for (const entry of entries) {
          if ("shift" in entry) {
            csvRows.push([...person, formatCsvDate(entry.date), formatShiftTime(entry.shift), "", "", "", "", 0, "", "", 0, 0, 0, 0, "", "No-show"]);
            continue;
          }
          const row = entry.row;
          const day = timesheetDay(row, today);
          const match = rosterMatches.find((m) => m.shift.employeeId === row.employeeId && m.clockedInAt && row.clockedInAt && new Date(m.clockedInAt).getTime() === new Date(row.clockedInAt).getTime());
          csvRows.push([
            ...person,
            formatCsvDate(row.workDate),
            match ? formatShiftTime(match.shift) : "",
            row.clockedInAt ? formatTime(row.clockedInAt) : "",
            row.clockedOutAt ? formatTime(row.clockedOutAt) : "",
            row.firstBreakStartedAt ? formatTime(row.firstBreakStartedAt) : "",
            row.firstBreakEndedAt ? formatTime(row.firstBreakEndedAt) : "",
            Math.round(day.breakHours * 60),
            row.lunchStartedAt ? formatTime(row.lunchStartedAt) : "",
            row.lunchEndedAt ? formatTime(row.lunchEndedAt) : "",
            Math.round(day.lunchHours * 60),
            Math.round((day.breakHours + day.lunchHours) * 60),
            hours2(day.totalHours),
            hours2(day.netHours),
            match?.status === "late" ? match.lateMinutes : "",
            day.missingClockOut ? "No clock-out: not counted" : !row.clockedOutAt ? "Still working" : "",
          ]);
        }
        csvRows.push([
          ...person,
          "TOTAL",
          `${s.days} day${s.days === 1 ? "" : "s"}`,
          "", "", "", "",
          Math.round(s.breakHours * 60),
          "", "",
          Math.round(s.lunchHours * 60),
          Math.round((s.breakHours + s.lunchHours) * 60),
          hours2(s.totalHours),
          hours2(s.netHours),
          "",
          [
            s.missingClockOuts ? `${s.missingClockOuts} day(s) without clock-out` : "",
            `Holiday left ${daysLeft(s.employeeId, "annual") ?? "—"}, sick left ${daysLeft(s.employeeId, "medical") ?? "—"}`,
          ].filter(Boolean).join("; "),
        ]);
      }
      downloadCsv(
        `timesheet-${startDate}-to-${endDate}-vertical.csv`,
        [
          "Name", "Surname", "Employee code", "Team", "Date", "Rostered shift", "Clock in", "Clock out",
          "Break start", "Break end", "Break minutes", "Lunch start", "Lunch end", "Lunch minutes",
          "Total break minutes", "Total hours", "Hours after breaks", "Late minutes", "Note",
        ],
        csvRows,
      );
    } finally {
      setExporting(false);
    }
  }

  // Printable report (print it, or "Save as PDF" in the print dialog): per
  // person, every day's clock-in, breaks, lunch, clock-out and hours, with
  // their approved leave days in the same timeline. With onlyEmployeeId, the
  // same report for just that one person.
  async function handlePrint(onlyEmployeeId?: string) {
    if (!sheetRows) return;
    const onlyThem = (employeeId: string) => !onlyEmployeeId || employeeId === onlyEmployeeId;
    // Open the tab synchronously so pop-up blockers allow it, then fill it.
    const win = window.open("", "_blank");
    if (!win) {
      setNotice("Allow pop-ups for this site to print or save the report as PDF.");
      return;
    }
    win.document.write('<p style="font-family: sans-serif; padding: 24px">Preparing report…</p>');
    setExporting(true);
    try {
      const [leave, holidays, byOthers] = await Promise.all([
        listRosterLeave(startDate, endDate),
        listHolidaysBetween(startDate, endDate).catch(() => [] as Array<{ date: string; name: string }>),
        // Audit trail: entries HR / a manager / the system made for someone.
        listAttendanceEntriesByOthers(startDate, endDate).catch(() => [] as AttendanceEntryByOther[]),
      ]);
      const approvedLeave = leave.filter((l) => l.status === "approved" && inView(l.employeeId) && names.has(l.employeeId) && onlyThem(l.employeeId));
      const people = new Map<string, TimesheetPrintPerson>();
      const personFor = (employeeId: string, fallbackName: string, fallbackCode: string) => {
        let person = people.get(employeeId);
        if (!person) {
          const who = names.get(employeeId);
          person = {
            employeeId,
            name: who?.name ?? fallbackName,
            code: who?.code ?? fallbackCode,
            team: teamOf(employeeId),
            rows: [],
            noShows: [],
            leave: [],
            enteredByOthers: [],
            holidayLeft: daysLeft(employeeId, "annual"),
            sickLeft: daysLeft(employeeId, "medical"),
          };
          people.set(employeeId, person);
        }
        return person;
      };
      for (const s of summaries.filter((s) => onlyThem(s.employeeId))) {
        const person = personFor(s.employeeId, s.employeeName, s.employeeCode);
        person.rows = s.rows;
        person.noShows = noShowsOf(s.employeeId);
      }
      for (const l of approvedLeave) {
        // A former employee is only on the report if they worked in the period.
        if (isFormer(l.employeeId) && !people.has(l.employeeId)) continue;
        personFor(l.employeeId, "Unknown", "").leave.push(l);
      }
      // Keep entries inside the period, plus any that belong to a day in it
      // (e.g. a night shift's clock-out after midnight on the last day).
      for (const x of byOthers) {
        const person = people.get(x.employeeId);
        if (!person) continue;
        const at = new Date(x.occurredAt).getTime();
        const local = toIsoDate(new Date(x.occurredAt));
        const onReportedDay = person.rows.some((r) =>
          [r.clockedInAt, r.clockedOutAt, r.firstBreakStartedAt, r.firstBreakEndedAt, r.lunchStartedAt, r.lunchEndedAt].some(
            (iso) => iso && new Date(iso).getTime() === at,
          ),
        );
        if (onReportedDay || (local >= startDate && local <= endDate)) person.enteredByOthers.push(x);
      }
      const ordered = [...people.values()].sort(
        (a, b) => (sort === "team" ? compareTeams(a.team, b.team) : 0) || a.name.localeCompare(b.name),
      );
      const single = onlyEmployeeId ? ordered[0] : undefined;
      const teamLabel = single
        ? [single.name, single.code, single.team].filter(Boolean).join(" · ")
        : (!teamFilter ? "All teams" : teamFilter === "none" ? NO_TEAM : teams.find((t) => t.id === teamFilter)?.name ?? "Selected team") +
          (search.trim() ? ` · matching “${search.trim()}”` : "");
      win.document.open();
      win.document.write(
        timesheetPrintHtml({
          people: ordered,
          startDate,
          endDate,
          today,
          teamLabel,
          // Becomes the suggested PDF file name.
          documentTitle: single ? `Timesheet ${single.name} ${startDate} to ${endDate}` : undefined,
          holidays: new Map(holidays.map((h) => [h.date, h.name])),
          // A manager may not be able to see an HR user's profile.
          recorderName: (id) => (id ? names.get(id)?.name ?? "HR / manager" : "System, or not recorded (before audit tracking)"),
        }),
      );
      win.document.close();
    } catch (err) {
      win.close();
      setNotice(errorMessage(err, "Couldn't prepare the report."));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="timesheet-range timesheet-controls">
        <label>
          From
          <DateInput value={startDate} max={endDate} onChange={setStartDate} />
        </label>
        <label>
          To
          <DateInput value={endDate} min={startDate} onChange={setEndDate} />
        </label>
        <button className="outline-button" onClick={() => handleExport("vertical")} disabled={exporting} title="One row per employee per day">
          <Icon name="download" size={15} /> Export vertical
        </button>
        <button className="outline-button" onClick={() => handleExport("horizontal")} disabled={exporting} title="One row per employee, with the days across">
          <Icon name="download" size={15} /> Export horizontal
        </button>
        <button
          className="outline-button"
          onClick={() => handlePrint()}
          disabled={exporting || !rows}
          title="Printable report: clock in/out, breaks, lunch, leave and hours per person. Use “Save as PDF” in the print dialog for a PDF."
        >
          <Icon name="download" size={15} /> Print / PDF
        </button>
      </div>
      <div className="list-controls">
        <div className="search-input">
          <Icon name="search" size={15} />
          <input
            type="search"
            placeholder="Search employee, code or team"
            aria-label="Search employees"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <TeamControls teams={teams} team={teamFilter} onTeam={setTeamFilter} sort={sort} onSort={(v) => setSort(v as TeamSort)} />
      </div>
      <div className="admin-stats">
        <Stat label="Employees" value={String(summaries.length)} note="In range" />
        <Stat label="Total hours" value={formatDurationHours(totalHours)} note="Clock-in to clock-out" />
        <Stat label="Breaks taken" value={formatDurationHours(totalBreaks)} note="First break and lunch" />
        <Stat
          label="Hours after breaks"
          value={formatDurationHours(totalNetHours)}
          note={totalMissingClockOuts ? `${totalMissingClockOuts} day${totalMissingClockOuts === 1 ? "" : "s"} without clock-out not counted` : "Total minus breaks"}
        />
        {usesRoster && (
          <>
            <Stat label="Scheduled hours" value={totalScheduled.toFixed(1)} note="Published roster, paid time" />
            <Stat label="Late / no-show" value={`${totalLate} / ${totalNoShows}`} note={`Late = over ${LATE_GRACE_MINUTES} min after shift start`} />
          </>
        )}
      </div>
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : summaries.length === 0 ? (
        search.trim() && rows.length > 0 ? (
          <EmptyPanel icon="search" title="No matches" note={`No one in this range matches "${search.trim()}".`} />
        ) : (
          <EmptyPanel icon="chart" title="No attendance in this range" note="Adjust the date range to see recorded hours." />
        )
      ) : (
        <section className="panel">
          <div className="panel-title"><h2>Timesheet overview</h2><span className="filter">{formatDate(startDate)} – {formatDate(endDate)}</span></div>
          <div className={`table-head ts-cols${usesRoster ? " roster" : ""}`}>
            <b>Employee</b>
            <b className="ts-optional">Days</b>
            {usesRoster && <b className="ts-optional">Scheduled</b>}
            <b>Total hours</b>
            <b className="ts-optional">Breaks</b>
            <b>After breaks</b>
            {usesRoster && <b className="ts-optional">Late / no-show</b>}
            <b className="ts-optional">Holiday left</b>
            <b className="ts-optional">Sick left</b>
            <b className="actions-head">Days</b>
          </div>
          {summaries.map((summary) => {
            const r = rosterStats.get(summary.employeeId);
            const team = teamOf(summary.employeeId);
            const isOpen = expanded === summary.employeeId;
            const noShows = noShowsOf(summary.employeeId);
            return (
              <Fragment key={summary.employeeId}>
                {groupHeader(summary.employeeId)}
                <div className="timesheet-person">
                  <div className={`table-row ts-cols${usesRoster ? " roster" : ""}`}>
                    <span>
                      {summary.employeeName}
                      <em className="asset-sub">
                        {summary.employeeCode}{team ? ` · ${team}` : ""}{isFormer(summary.employeeId) ? " · Former employee" : ""}
                      </em>
                    </span>
                    <span className="ts-optional">{summary.days}</span>
                    {usesRoster && <span className="ts-optional">{r ? `${r.scheduled.toFixed(1)}h` : "—"}</span>}
                    <span>{formatDurationHours(summary.totalHours)}</span>
                    <span className="ts-optional">{formatDurationHours(summary.breakHours + summary.lunchHours)}</span>
                    <span>
                      <b className={r && summary.netHours < r.scheduled - 0.25 ? "under-hours" : undefined}>{formatDurationHours(summary.netHours)}</b>
                      {summary.missingClockOuts > 0 && (
                        <em className="asset-sub under-hours">{summary.missingClockOuts} without clock-out</em>
                      )}
                    </span>
                    {usesRoster && (
                      <span className="ts-optional">
                        {r?.late ? <span className="pill pending">{r.late}</span> : "0"} / {r?.noShows ? <span className="pill danger">{r.noShows}</span> : "0"}
                      </span>
                    )}
                    <span className="ts-optional">{formatDaysLeft(summary.employeeId, "annual")}</span>
                    <span className="ts-optional">{formatDaysLeft(summary.employeeId, "medical")}</span>
                    <span className="row-actions">
                      <button
                        className="icon-action"
                        onClick={() => handlePrint(summary.employeeId)}
                        disabled={exporting}
                        aria-label={`Print or save ${summary.employeeName}'s timesheet as PDF`}
                        title={`Print / PDF for ${summary.employeeName} only`}
                      >
                        <Icon name="printer" size={15} />
                      </button>
                      {(summary.rows.length > 0 || noShows.length > 0) && (
                        <button
                          className="icon-action"
                          onClick={() => setExpanded(isOpen ? null : summary.employeeId)}
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Hide" : "Show"} ${summary.employeeName}'s days`}
                          title={isOpen ? "Hide days" : "Show each day"}
                        >
                          <Icon name="chevronRight" size={15} className={isOpen ? "rotate-90" : undefined} />
                        </button>
                      )}
                    </span>
                  </div>
                  {isOpen && <TimesheetDays rows={summary.rows} noShows={noShows} today={today} />}
                </div>
              </Fragment>
            );
          })}
        </section>
      )}
    </>
  );
}

// -- Printable timesheet report (opened in its own tab, then printed / saved as PDF) --

interface TimesheetPrintPerson {
  employeeId: string;
  name: string;
  code: string;
  team: string | null;
  rows: AdminTimesheetRow[];
  noShows: RosterShift[];
  // Approved leave overlapping the period.
  leave: RosterLeave[];
  // Events HR / a manager / the system entered for them (audit trail).
  enteredByOthers: AttendanceEntryByOther[];
  holidayLeft: number | null;
  sickLeft: number | null;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

// Organisation of Working Time Act 1997 limits the report checks against.
const MIN_DAILY_REST_HOURS = 11; // s.11
const WEEKLY_HOURS_LIMIT = 48; // s.15 -- an average over 4 months, so one long week is a flag, not a breach
const BREAK_RULES = { shortShiftHours: 4.5, shortBreakHours: 0.25, longShiftHours: 6, longBreakHours: 0.5 }; // s.12

const PRINT_EVENT_LABELS: Record<string, string> = {
  clock_in: "Clock in",
  clock_out: "Clock out",
  break_start: "First break start",
  break_end: "First break end",
  lunch_start: "Lunch start",
  lunch_end: "Lunch end",
};

function timesheetPrintHtml({
  people,
  startDate,
  endDate,
  today,
  teamLabel,
  documentTitle,
  holidays,
  recorderName,
}: {
  people: TimesheetPrintPerson[];
  startDate: string;
  endDate: string;
  today: string;
  teamLabel: string;
  documentTitle?: string;
  holidays: Map<string, string>;
  recorderName: (id: string | null) => string;
}): string {
  const e = escapeHtml;
  const longDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(APP_LOCALE, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const time = (iso: string | null) => (iso ? formatTime(iso) : "—");
  const dur = (hours: number) => formatDurationHours(hours);
  const isWeekend = (iso: string) => {
    const day = new Date(`${iso}T00:00:00`).getDay();
    return day === 0 || day === 6;
  };
  const period = startDate === endDate ? longDate(startDate) : `${longDate(startDate)} – ${longDate(endDate)}`;
  const generated = new Date().toLocaleString(APP_LOCALE, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  type Check = { name: string; when: string; issue: string };
  type OpenItem = { name: string; date: string; issue: string };
  const allChecks: Check[] = [];
  const allOpen: OpenItem[] = [];
  const auditRows: string[] = [];

  const computed = people.map((person) => {
    // Leave days inside the period, one per working day: weekends and bank
    // holidays aren't leave days (matches how leave is charged).
    const leaveDays: Array<{ date: string; leave: RosterLeave }> = [];
    for (const l of person.leave) {
      const from = l.startsOn > startDate ? l.startsOn : startDate;
      const to = l.endsOn < endDate ? l.endsOn : endDate;
      for (let d = from; d <= to; d = addDays(d, 1)) {
        if (!isWeekend(d) && !holidays.has(d)) leaveDays.push({ date: d, leave: l });
      }
    }

    const rows = [...person.rows].sort((a, b) => (a.clockedInAt ?? a.workDate).localeCompare(b.clockedInAt ?? b.workDate));
    type DayInfo = { row: AdminTimesheetRow; day: TimesheetDay; notes: string[] };
    const days: DayInfo[] = [];
    let previousOut: string | null = null;
    for (const row of rows) {
      const day = timesheetDay(row, today);
      const notes: string[] = [];
      const breaks = day.breakHours + day.lunchHours;
      if (day.missingClockOut) {
        notes.push('<span class="warn">No clock-out — needs correcting</span>');
        allOpen.push({ name: person.name, date: row.workDate, issue: `Clocked in ${time(row.clockedInAt)}, no clock-out recorded` });
      }
      for (const [start, end, label] of [
        [row.firstBreakStartedAt, row.firstBreakEndedAt, "First break"],
        [row.lunchStartedAt, row.lunchEndedAt, "Lunch"],
      ] as const) {
        if (start && !end && row.workDate < today) {
          notes.push(`<span class="warn">${label} not ended</span>`);
          allOpen.push({ name: person.name, date: row.workDate, issue: `${label} started ${time(start)}, never ended` });
        }
      }
      if (!day.missingClockOut && row.clockedOutAt) {
        if (day.totalHours > BREAK_RULES.longShiftHours && breaks < BREAK_RULES.longBreakHours) {
          const issue = `Breaks ${dur(breaks) === "—" ? "none" : dur(breaks)} on a ${dur(day.totalHours)} shift (30 min required after 6h)`;
          notes.push(`<span class="flag">${issue}</span>`);
          allChecks.push({ name: person.name, when: longDate(row.workDate), issue });
        } else if (day.totalHours > BREAK_RULES.shortShiftHours && breaks < BREAK_RULES.shortBreakHours) {
          const issue = `Breaks ${dur(breaks) === "—" ? "none" : dur(breaks)} on a ${dur(day.totalHours)} shift (15 min required after 4h 30m)`;
          notes.push(`<span class="flag">${issue}</span>`);
          allChecks.push({ name: person.name, when: longDate(row.workDate), issue });
        }
      }
      if (previousOut && row.clockedInAt) {
        const rest = (new Date(row.clockedInAt).getTime() - new Date(previousOut).getTime()) / 3600000;
        if (rest >= 0 && rest < MIN_DAILY_REST_HOURS) {
          const issue = `Only ${dur(rest)} rest since the previous shift (11h required)`;
          notes.push(`<span class="flag">${issue}</span>`);
          allChecks.push({ name: person.name, when: longDate(row.workDate), issue });
        }
      }
      if (row.clockedOutAt) previousOut = row.clockedOutAt;
      const others = person.enteredByOthers.filter((x) =>
        [
          ["clock_in", row.clockedInAt],
          ["clock_out", row.clockedOutAt],
          ["break_start", row.firstBreakStartedAt],
          ["break_end", row.firstBreakEndedAt],
          ["lunch_start", row.lunchStartedAt],
          ["lunch_end", row.lunchEndedAt],
        ].some(([type, iso]) => iso && x.eventType === type && new Date(iso).getTime() === new Date(x.occurredAt).getTime()),
      );
      if (others.length) notes.push(`<span class="muted">* entered by ${e([...new Set(others.map((x) => recorderName(x.recordedBy)))].join(", "))}</span>`);
      days.push({ row, day, notes });
    }

    for (const x of person.enteredByOthers) {
      const backdated = new Date(x.enteredAt).getTime() - new Date(x.occurredAt).getTime() > 15 * 60000;
      auditRows.push(`<tr>
        <td>${e(person.name)}</td>
        <td>${e(PRINT_EVENT_LABELS[x.eventType] ?? x.eventType)}</td>
        <td>${e(dateTime(x.occurredAt))}</td>
        <td>${e(dateTime(x.enteredAt))}${backdated ? ' <span class="flag">backdated</span>' : ""}</td>
        <td>${e(recorderName(x.recordedBy))}</td>
      </tr>`);
    }

    let total = 0;
    let breaks = 0;
    let lunch = 0;
    let net = 0;
    let missing = 0;
    for (const { day } of days) {
      total += day.totalHours;
      breaks += day.breakHours;
      lunch += day.lunchHours;
      net += day.netHours;
      if (day.missingClockOut) missing += 1;
    }
    const leaveByType = new Map<string, number>();
    for (const { leave } of leaveDays) leaveByType.set(leave.leaveType, (leaveByType.get(leave.leaveType) ?? 0) + 1);
    return { person, days, leaveDays, total, breaks, lunch, net, missing, leaveByType };
  });

  const leaveSummary = (byType: Map<string, number>) =>
    byType.size === 0 ? "—" : [...byType.entries()].map(([type, n]) => `${leaveTypeLabel(type)} ${n}`).join(", ");
  const left = (n: number | null) => (n === null ? "—" : formatLeaveDays(n));

  const personSections = computed
    .map((c) => {
      type Entry = { date: string; order: number; html: string };
      const entries: Entry[] = [];
      const mark = (x: AttendanceEntryByOther[], eventType: string, iso: string | null) =>
        iso && x.some((v) => v.eventType === eventType && new Date(v.occurredAt).getTime() === new Date(iso).getTime())
          ? '<sup class="mark">*</sup>'
          : "";
      const by = c.person.enteredByOthers;
      for (const { row, day, notes } of c.days) {
        const out = row.clockedOutAt ? `${time(row.clockedOutAt)}${mark(by, "clock_out", row.clockedOutAt)}` : day.missingClockOut ? '<span class="warn">None</span>' : "Still working";
        const range = (start: string | null, end: string | null, startType: string, endType: string, hours: number) =>
          start
            ? `${time(start)}${mark(by, startType, start)} – ${end ? `${time(end)}${mark(by, endType, end)}` : "not ended"}${end ? ` <span class="muted">(${dur(hours)})</span>` : ""}`
            : "—";
        entries.push({
          date: row.workDate,
          order: 0,
          html: `<tr>
            <td>${longDate(row.workDate)}</td>
            <td>${time(row.clockedInAt)}${mark(by, "clock_in", row.clockedInAt)}</td>
            <td>${range(row.firstBreakStartedAt, row.firstBreakEndedAt, "break_start", "break_end", day.breakHours)}</td>
            <td>${range(row.lunchStartedAt, row.lunchEndedAt, "lunch_start", "lunch_end", day.lunchHours)}</td>
            <td>${out}</td>
            <td class="num">${dur(day.totalHours)}</td>
            <td class="num">${dur(day.breakHours + day.lunchHours)}</td>
            <td class="num"><b>${dur(day.netHours)}</b></td>
            <td>${notes.join("<br>")}</td>
          </tr>`,
        });
      }
      for (const shift of c.person.noShows) {
        entries.push({
          date: shift.shiftDate,
          order: 1,
          html: `<tr class="noshow"><td>${longDate(shift.shiftDate)}</td><td colspan="7"><span class="warn">No-show</span> — rostered ${e(formatShiftTime(shift))}</td><td></td></tr>`,
        });
      }
      for (const { date, leave } of c.leaveDays) {
        entries.push({
          date,
          order: 2,
          html: `<tr class="leave"><td>${longDate(date)}</td><td colspan="7"><b>${e(leaveTypeLabel(leave.leaveType))} leave</b></td><td>${leave.note ? e(leave.note) : ""}</td></tr>`,
        });
      }
      entries.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

      // Weekly subtotals (Mon–Sun): hours worked each week, as the Act's
      // records require, with the 48h and weekly-rest checks.
      const body: string[] = [];
      const weekOf = (iso: string) => weekStart(iso);
      const weeks = [...new Set(entries.map((x) => weekOf(x.date)))];
      for (const week of weeks) {
        body.push(...entries.filter((x) => weekOf(x.date) === week).map((x) => x.html));
        const weekDays = c.days.filter((d) => weekOf(d.row.workDate) === week);
        const weekNet = weekDays.reduce((sum, d) => sum + d.day.netHours, 0);
        const weekTotal = weekDays.reduce((sum, d) => sum + d.day.totalHours, 0);
        const weekBreaks = weekDays.reduce((sum, d) => sum + d.day.breakHours + d.day.lunchHours, 0);
        const daysWorked = new Set(weekDays.map((d) => d.row.workDate)).size;
        const flags: string[] = [];
        const weekLabel = `week of ${longDate(week)}`;
        if (weekNet > WEEKLY_HOURS_LIMIT) {
          const issue = `${dur(weekNet)} worked (over 48h — the limit is a 4-month average)`;
          flags.push(`<span class="flag">${issue}</span>`);
          allChecks.push({ name: c.person.name, when: weekLabel, issue });
        }
        if (daysWorked >= 7) {
          const issue = "Worked all 7 days — no 24h weekly rest";
          flags.push(`<span class="flag">${issue}</span>`);
          allChecks.push({ name: c.person.name, when: weekLabel, issue });
        }
        body.push(`<tr class="week">
          <td colspan="5">Week of ${longDate(week)} — ${daysWorked} day${daysWorked === 1 ? "" : "s"} worked</td>
          <td class="num">${dur(weekTotal)}</td><td class="num">${dur(weekBreaks)}</td><td class="num"><b>${dur(weekNet)}</b></td>
          <td>${flags.join("<br>")}</td>
        </tr>`);
      }
      const bodyHtml = body.length ? body.join("") : '<tr><td colspan="9" class="muted">No attendance or leave in this period.</td></tr>';
      return `<section class="person">
        <h2>${e(c.person.name)} <span class="muted">${e(c.person.code)}${c.person.team ? ` · ${e(c.person.team)}` : ""}</span></h2>
        <table>
          <thead><tr>
            <th>Date</th><th>Clock in</th><th>First break</th><th>Lunch</th><th>Clock out</th>
            <th class="num">Total</th><th class="num">Breaks</th><th class="num">Hours worked</th><th>Notes</th>
          </tr></thead>
          <tbody>${bodyHtml}</tbody>
          <tfoot><tr>
            <td colspan="5"><b>Period total</b> — ${c.days.length} day${c.days.length === 1 ? "" : "s"} worked${c.leaveDays.length ? `, ${c.leaveDays.length} leave day${c.leaveDays.length === 1 ? "" : "s"} (${e(leaveSummary(c.leaveByType))})` : ""}${c.missing ? `, <span class="warn">${c.missing} without clock-out (not counted)</span>` : ""}</td>
            <td class="num">${dur(c.total)}</td><td class="num">${dur(c.breaks + c.lunch)}</td><td class="num"><b>${dur(c.net)}</b></td><td></td>
          </tr></tfoot>
        </table>
      </section>`;
    })
    .join("");

  const summaryRows = computed
    .map((c) => {
      const flags = allChecks.filter((x) => x.name === c.person.name).length;
      const open = allOpen.filter((x) => x.name === c.person.name).length;
      return `<tr>
        <td><b>${e(c.person.name)}</b><br><span class="muted">${e(c.person.code)}${c.person.team ? ` · ${e(c.person.team)}` : ""}</span></td>
        <td class="num">${c.days.length}</td>
        <td class="num">${dur(c.total)}</td>
        <td class="num">${dur(c.breaks)}</td>
        <td class="num">${dur(c.lunch)}</td>
        <td class="num"><b>${dur(c.net)}</b></td>
        <td>${e(leaveSummary(c.leaveByType))}</td>
        <td class="num">${left(c.person.holidayLeft)}</td>
        <td class="num">${left(c.person.sickLeft)}</td>
        <td class="num">${open ? `<span class="warn">${open}</span>` : "0"} / ${flags ? `<span class="flag">${flags}</span>` : "0"}</td>
      </tr>`;
    })
    .join("");

  const totals = computed.reduce(
    (t, c) => ({ days: t.days + c.days.length, total: t.total + c.total, breaks: t.breaks + c.breaks, lunch: t.lunch + c.lunch, net: t.net + c.net, leave: t.leave + c.leaveDays.length }),
    { days: 0, total: 0, breaks: 0, lunch: 0, net: 0, leave: 0 },
  );

  const openTable = allOpen.length
    ? `<table><thead><tr><th>Employee</th><th>Date</th><th>To correct</th></tr></thead><tbody>${allOpen
        .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
        .map((x) => `<tr><td>${e(x.name)}</td><td>${longDate(x.date)}</td><td class="warn">${e(x.issue)}</td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="ok">None — every day in this period has a clock-out and finished breaks.</p>';
  const checksTable = allChecks.length
    ? `<table><thead><tr><th>Employee</th><th>When</th><th>Check</th></tr></thead><tbody>${allChecks
        .map((x) => `<tr><td>${e(x.name)}</td><td>${e(x.when)}</td><td class="flag">${e(x.issue)}</td></tr>`)
        .join("")}</tbody></table>`
    : '<p class="ok">No rest, break or weekly-hours issues found in this period.</p>';
  const auditTable = auditRows.length
    ? `<table><thead><tr><th>Employee</th><th>Event</th><th>Recorded time</th><th>Entered on</th><th>Entered by</th></tr></thead><tbody>${auditRows.join("")}</tbody></table>`
    : '<p class="ok">None — every event in this period was recorded by the employee (kiosk or app).</p>';

  return `<!doctype html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<title>${e(documentTitle ?? `Timesheet ${startDate} to ${endDate}`)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font-family: Inter, "Segoe UI", Arial, sans-serif; font-size: 11px; color: #161a2e; background: #fff; }
  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-bottom: 2px solid #232b6a; padding-bottom: 10px; margin-bottom: 16px; }
  h1 { margin: 0; font-size: 18px; color: #232b6a; }
  h2 { margin: 0 0 6px; font-size: 13px; }
  .meta { text-align: right; line-height: 1.5; }
  .muted { color: #6b7280; font-weight: normal; }
  .warn { color: #b42318; font-weight: 600; }
  .flag { color: #a1650a; font-weight: 600; }
  .ok { color: #1f7a4a; margin: 0 0 6px; }
  .mark { color: #2b6cd6; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
  th, td { padding: 4px 6px; border: 1px solid #d4d9e6; text-align: left; vertical-align: top; }
  th { background: #f1f3f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.03em; }
  thead { display: table-header-group; }
  tfoot td { background: #f1f3f9; }
  .num { text-align: right; white-space: nowrap; }
  tr { break-inside: avoid; }
  tr.leave td { background: #eef4ff; }
  tr.noshow td { background: #fff4f2; }
  tr.week td { background: #f7f8fc; font-weight: 600; }
  section { margin-bottom: 18px; }
  .person { break-inside: avoid-page; }
  .actions { position: fixed; top: 12px; right: 12px; }
  .actions button { padding: 8px 14px; border: 0; border-radius: 6px; background: #232b6a; color: #fff; font: inherit; font-size: 12px; cursor: pointer; }
  @media print { body { padding: 0; } .actions { display: none; } }
</style>
</head>
<body>
<div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div>
<header>
  <div>
    <h1>Timesheet report</h1>
    <div>${e(period)} · ${e(teamLabel)}</div>
  </div>
  <div class="meta muted">Balkania HRM<br>Generated ${e(generated)}</div>
</header>
<section>
  <h2>Summary</h2>
  <table>
    <thead><tr>
      <th>Employee</th><th class="num">Days worked</th><th class="num">Total hours</th><th class="num">First breaks</th><th class="num">Lunch</th>
      <th class="num">Hours worked</th><th>Leave taken (days)</th><th class="num">Holiday left</th><th class="num">Sick left</th><th class="num">Open / checks</th>
    </tr></thead>
    <tbody>${summaryRows || '<tr><td colspan="10" class="muted">No one in this period.</td></tr>'}</tbody>
    <tfoot><tr>
      <td><b>All employees (${computed.length})</b></td><td class="num">${totals.days}</td><td class="num">${dur(totals.total)}</td>
      <td class="num">${dur(totals.breaks)}</td><td class="num">${dur(totals.lunch)}</td><td class="num"><b>${dur(totals.net)}</b></td>
      <td>${totals.leave} day${totals.leave === 1 ? "" : "s"}</td><td></td><td></td><td class="num">${allOpen.length} / ${allChecks.length}</td>
    </tr></tfoot>
  </table>
  <p class="muted">Total hours = clock-in to clock-out. Hours worked = total minus first break and lunch (rest breaks aren't working time). A past day without a clock-out can't be measured: it counts as 0 and is listed under Open items until corrected. Leave days skip weekends and bank holidays; only approved leave is shown. Holiday/sick left are today's balances.</p>
</section>
<section>
  <h2>Open items — records to correct</h2>
  ${openTable}
</section>
<section>
  <h2>Working time checks (Organisation of Working Time Act 1997)</h2>
  <p class="muted">Flags for review, not findings: 11 consecutive hours' rest between shifts (s.11); a 15-minute break after 4h 30m and 30 minutes after 6h (s.12); 24 hours' rest each week (s.13); 48 hours a week, averaged over 4 months (s.15). Exemptions and averaging may apply.</p>
  ${checksTable}
</section>
<section>
  <h2>Audit trail — entries made on an employee's behalf</h2>
  <p class="muted">Clock-ins, breaks and clock-outs keyed in by HR, a manager or the system rather than by the employee. Marked <sup class="mark">*</sup> in the daily tables below.</p>
  ${auditTable}
</section>
${personSections}
<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 200); });</script>
</body>
</html>`;
}

// Day-by-day breakdown for one person: when they worked, both breaks, and
// the hours before and after breaks.
function TimesheetDays({ rows, noShows, today }: { rows: AdminTimesheetRow[]; noShows: RosterShift[]; today: string }) {
  const entries = [
    ...rows.map((row) => ({ date: row.workDate, row, shift: null as RosterShift | null })),
    ...noShows.map((shift) => ({ date: shift.shiftDate, row: null as AdminTimesheetRow | null, shift })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="timesheet-days">
      <div className="timesheet-day head">
        <b>Date</b><b>Worked</b><b>First break</b><b>Lunch</b><b>Total</b><b>Breaks</b><b>After breaks</b>
      </div>
      {entries.map(({ date, row, shift }) => {
        if (!row) {
          return (
            <div className="timesheet-day" key={`no-show-${shift!.id}`}>
              <span>{formatDate(date)}</span>
              <span><span className="pill danger">No-show</span></span>
              <span className="muted">Rostered {formatShiftTime(shift!)}</span>
              <span />
              <span>—</span><span>—</span><span>—</span>
            </div>
          );
        }
        const day = timesheetDay(row, today);
        return (
          <div className="timesheet-day" key={`${row.employeeId}-${row.workDate}`}>
            <span>{formatDate(date)}</span>
            <span>
              {row.clockedInAt ? formatTime(row.clockedInAt) : "—"} –{" "}
              {row.clockedOutAt ? formatTime(row.clockedOutAt) : day.missingClockOut ? <span className="pill danger">No clock-out</span> : "still working"}
            </span>
            <span>{formatTimeRange(row.firstBreakStartedAt, row.firstBreakEndedAt)}</span>
            <span>{formatTimeRange(row.lunchStartedAt, row.lunchEndedAt)}</span>
            <span>{formatDurationHours(day.totalHours)}</span>
            <span>{formatDurationHours(day.breakHours + day.lunchHours)}</span>
            <span><b>{formatDurationHours(day.netHours)}</b></span>
          </div>
        );
      })}
    </div>
  );
}

type LeaveTypeFilterValue = "all" | "annual" | "medical" | "unpaid" | "other";

const LEAVE_TYPE_FILTERS: Array<[LeaveTypeFilterValue, string]> = [
  ["all", "All types"],
  ["annual", "Annual"],
  ["medical", "Sick"],
  ["unpaid", "Unpaid"],
  ["other", "Other"],
];

function matchesLeaveType(leaveType: string, filter: LeaveTypeFilterValue) {
  return filter === "all" || leaveType === filter;
}

function leaveTypeFilterLabel(filter: LeaveTypeFilterValue) {
  return filter === "all" ? "leave" : filter === "medical" ? "sick leave" : `${filter} leave`;
}

function LeaveTypeFilter({ value, onChange }: { value: LeaveTypeFilterValue; onChange: (value: LeaveTypeFilterValue) => void }) {
  return (
    <div className="type-filter" role="group" aria-label="Filter by leave type">
      {LEAVE_TYPE_FILTERS.map(([key, label]) => (
        <button key={key} className={value === key ? "active" : ""} aria-pressed={value === key} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

// Calendar days, inclusive -- the same count the server uses for balances.
function leaveDays(row: { startsOn: string; endsOn: string; workingDays?: number }) {
  // Stored per request: calendar days minus bank holidays.
  if (row.workingDays !== undefined) return row.workingDays;
  return Math.round((Date.parse(`${row.endsOn}T00:00:00Z`) - Date.parse(`${row.startsOn}T00:00:00Z`)) / 86400000) + 1;
}

// Per-employee sick leave for the current calendar year (sick leave resets on
// 1 January under the Sick Leave Act 2022, unlike the April leave year).
// "Occasions" counts approved sick requests, each request being one absence.
// "Days taken" is the sick balance's "used" when there is one: approvals add to
// it, and HR can set it directly (e.g. days taken before Balkania HRM), so it
// can be higher than the requests listed here.
function SickLeaveReport({ setNotice, isHrAdmin, filter }: NoticeProps & { isHrAdmin: boolean; filter: LeaveFilter }) {
  const [rows, setRows] = useState<AdminLeaveRequest[] | null>(null);
  const [balances, setBalances] = useState<AdminLeaveBalance[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  // undefined = closed, null = "Set sick days" for a person picked in the modal.
  const [editing, setEditing] = useState<{ employeeId: string; employeeName: string } | null | undefined>(undefined);
  // HR only: statutory sick pay per employee for the year.
  const [sickPay, setSickPay] = useState<Map<string, StatutorySickPay>>(new Map());
  const yearStart = currentSickYearStart();

  function load() {
    listSickLeave(yearStart)
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load sick leave.")));
    if (isHrAdmin) {
      getStatutorySickPaySummary(Number(yearStart.slice(0, 4)))
        .then((data) => setSickPay(new Map(data.map((d) => [d.employeeId, d]))))
        .catch(() => setSickPay(new Map()));
    }
    // Balances are a nice-to-have; the report still works from requests alone.
    listLeaveBalances()
      .then(setBalances)
      .catch(() => setBalances([]));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearStart]);

  const sickBalances = useMemo(() => balances.filter((b) => b.leaveType === "medical"), [balances]);

  const people = useMemo(() => {
    const byEmployee = new Map<string, { employeeId: string; employeeName: string; entries: AdminLeaveRequest[] }>();
    for (const row of rows ?? []) {
      const entry = byEmployee.get(row.employeeId) ?? { employeeId: row.employeeId, employeeName: row.employeeName, entries: [] };
      entry.entries.push(row);
      byEmployee.set(row.employeeId, entry);
    }
    // People with sick days recorded on their balance but no requests in the app.
    for (const b of sickBalances) {
      if (b.used > 0 && !byEmployee.has(b.employeeId)) {
        byEmployee.set(b.employeeId, { employeeId: b.employeeId, employeeName: b.employeeName, entries: [] });
      }
    }
    return [...byEmployee.values()]
      .map((p) => {
        const approved = p.entries.filter((e) => e.status === "approved");
        const sickBalance = sickBalances.find((b) => b.employeeId === p.employeeId) ?? null;
        return {
          ...p,
          balance: sickBalance,
          daysTaken: sickBalance ? sickBalance.used : approved.reduce((sum, e) => sum + leaveDays(e), 0),
          occasions: approved.length,
          pendingDays: p.entries.filter((e) => e.status === "pending").reduce((sum, e) => sum + leaveDays(e), 0),
          lastSickDay: approved.reduce<string | null>((latest, e) => (!latest || e.endsOn > latest ? e.endsOn : latest), null),
          // With no yearly sick allowance, "left" would just be minus the days taken.
          remaining: sickBalance && sickBalance.entitlement > 0 ? sickBalance.earned - sickBalance.used : null,
        };
      })
      .sort((a, b) => b.daysTaken - a.daysTaken || a.employeeName.localeCompare(b.employeeName));
  }, [rows, sickBalances]);

  const visible = people.filter((p) => filter.matches(p.employeeId, p.employeeName));
  const totals = {
    days: people.reduce((sum, p) => sum + p.daysTaken, 0),
    people: people.filter((p) => p.daysTaken > 0).length,
    pending: (rows ?? []).filter((r) => r.status === "pending").length,
    sickPay: [...sickPay.values()].reduce((sum, p) => sum + p.sspAmount, 0),
  };

  async function handleExport() {
    if (!rows || rows.length === 0) return;
    const nameOf = await loadExportNames();
    downloadCsv(
      `sick-leave-${yearStart.slice(0, 4)}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Name", "Surname", "From", "To", "Days", "Status", "Medical certificate"],
      [...rows]
        .sort((a, b) => a.employeeName.localeCompare(b.employeeName) || a.startsOn.localeCompare(b.startsOn))
        .map((r) => [...nameOf(r.employeeId, r.employeeName), formatCsvDate(r.startsOn), formatCsvDate(r.endsOn), leaveDays(r), r.status, r.medicalCertificatePath ? "Yes" : "No"]),
    );
  }

  return (
    <>
      <div className="admin-stats">
        <Stat label="Sick days taken" value={formatLeaveDays(totals.days)} note={`Approved, since ${formatDate(yearStart)}`} />
        <Stat label="Employees off sick" value={String(totals.people)} note="At least one sick day this year" />
        <Stat label="Pending sick requests" value={String(totals.pending)} note="Awaiting a certificate or decision" />
        {isHrAdmin && (
          <Stat
            label="Statutory sick pay"
            value={`€${totals.sickPay.toFixed(2)}`}
            note={`Up to ${STATUTORY_SICK_DAYS} certified days each, 70% of daily pay capped at €110`}
          />
        )}
      </div>
      <Toolbar
        action={isHrAdmin ? "Set sick days" : undefined}
        onAction={isHrAdmin ? () => setEditing(null) : undefined}
        onExport={rows && rows.length > 0 ? handleExport : undefined}
      />
      {editing !== undefined && (
        <SickDaysModal
          person={editing}
          balances={sickBalances}
          onClose={() => setEditing(undefined)}
          onSaved={(employeeName) => {
            setEditing(undefined);
            setNotice(`Sick days saved for ${employeeName}.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : people.length === 0 ? (
        <EmptyPanel icon="calendar" title="No sick leave this year" note={`Sick days declared since ${formatDate(yearStart)} will appear here.`} />
      ) : (
        <section className="panel">
          <div className="table-head cols-6">
            <b>Employee</b><b>Days taken</b><b>Occasions</b><b>Last sick day</b><b>Sick days left</b><b className="actions-head">Details</b>
          </div>
          {visible.map((p) => (
            <div key={p.employeeId} className="sick-person">
              <div className="table-row cols-6">
                <span className="person-cell">
                  <i className="person-dot">{p.employeeName[0]}</i>
                  <span className="person-name">{p.employeeName}</span>
                </span>
                <span>
                  <b>{formatLeaveDays(p.daysTaken)}</b>
                  {p.pendingDays > 0 && <em className="asset-sub">+{p.pendingDays} pending</em>}
                  {sickPay.get(p.employeeId) && (
                    <em className="asset-sub">
                      {sickPay.get(p.employeeId)!.sspDays} SSP day{sickPay.get(p.employeeId)!.sspDays === 1 ? "" : "s"} · €
                      {sickPay.get(p.employeeId)!.sspAmount.toFixed(2)}
                    </em>
                  )}
                </span>
                <span>{p.occasions}</span>
                <span>{p.lastSickDay ? formatDate(p.lastSickDay) : "—"}</span>
                <span>{p.remaining === null ? "—" : formatLeaveDays(p.remaining)}</span>
                <span className="row-actions">
                  {isHrAdmin && (
                    <button
                      className="icon-action"
                      onClick={() => setEditing({ employeeId: p.employeeId, employeeName: p.employeeName })}
                      aria-label={`Edit ${p.employeeName}'s sick days`}
                      title="Edit sick days"
                    >
                      <Icon name="edit" size={15} />
                    </button>
                  )}
                  {p.entries.length > 0 && (
                    <button
                      className="icon-action"
                      onClick={() => setExpanded(expanded === p.employeeId ? null : p.employeeId)}
                      aria-expanded={expanded === p.employeeId}
                      aria-label={`${expanded === p.employeeId ? "Hide" : "Show"} ${p.employeeName}'s sick days`}
                    >
                      <Icon name="chevronRight" size={15} className={expanded === p.employeeId ? "rotate-90" : undefined} />
                    </button>
                  )}
                </span>
              </div>
              {expanded === p.employeeId && p.entries.length > 0 && (
                <ul className="sick-entries">
                  {p.entries.map((e) => (
                    <li key={e.id}>
                      <span>{formatDate(e.startsOn)}{e.endsOn !== e.startsOn ? ` – ${formatDate(e.endsOn)}` : ""}</span>
                      <span className="muted small">{leaveDays(e)} day{leaveDays(e) === 1 ? "" : "s"}</span>
                      <span className={`pill ${leaveStatusClass(e.status)}`}>{e.status}</span>
                      <MedicalCertificateControl
                        employeeId={e.employeeId}
                        requestId={e.id}
                        path={e.medicalCertificatePath}
                        onUploaded={load}
                        setNotice={setNotice}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

// Sets the sick days taken this calendar year (the "medical" balance's used)
// and the yearly sick allowance (at least the statutory days). "Remaining" isn't sent, so any imported
// adjustment stays as it is.
function SickDaysModal({
  person,
  balances,
  onClose,
  onSaved,
}: {
  // null = pick the person in the modal.
  person: { employeeId: string; employeeName: string } | null;
  balances: AdminLeaveBalance[];
  onClose: () => void;
  onSaved: (employeeName: string) => void;
}) {
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [employeeId, setEmployeeId] = useState(person?.employeeId ?? "");
  const current = balances.find((b) => b.employeeId === employeeId) ?? null;
  const [used, setUsed] = useState(current ? formatLeaveDays(current.used) : "");
  const [entitlement, setEntitlement] = useState(current ? formatLeaveDays(current.entitlement) : String(STATUTORY_SICK_DAYS));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (person) return;
    listEmployees()
      .then((data) => setEmployees(data.filter((e) => e.active)))
      .catch(() => setEmployees([]));
  }, [person]);

  function pickEmployee(id: string) {
    setEmployeeId(id);
    const balance = balances.find((b) => b.employeeId === id);
    setUsed(balance ? formatLeaveDays(balance.used) : "");
    setEntitlement(balance ? formatLeaveDays(balance.entitlement) : String(STATUTORY_SICK_DAYS));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setError("Choose an employee.");
      return;
    }
    const usedValue = Number(used);
    if (used.trim() === "" || !Number.isFinite(usedValue) || usedValue < 0) {
      setError("Sick days taken must be zero or more.");
      return;
    }
    const entitlementValue = Number(entitlement);
    if (entitlement.trim() === "" || !Number.isFinite(entitlementValue) || entitlementValue < STATUTORY_SICK_DAYS) {
      setError(`The yearly sick allowance can't be less than the statutory ${STATUTORY_SICK_DAYS} days.`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await setLeaveBalance({ employeeId, leaveType: "medical", entitlement: entitlementValue, used: usedValue, remaining: null });
      onSaved(person?.employeeName ?? employees.find((e) => e.id === employeeId)?.fullName ?? "employee");
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the sick days."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{person ? `${person.employeeName} — sick days` : "Set sick days"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          {!person && (
            <label>
              Employee or manager
              <select required value={employeeId} onChange={(e) => pickEmployee(e.target.value)} disabled={saving}>
                <option value="">Select a person</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.fullName}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Sick days taken this year
            <input type="number" min="0" step="0.5" required value={used} onChange={(e) => setUsed(e.target.value)} disabled={saving} />
            <small className="field-hint">
              Total since {formatDate(currentSickYearStart())}, including days from before Balkania HRM. Approved sick requests add to this automatically.
            </small>
          </label>
          <label>
            Yearly sick allowance (days)
            <input type="number" min={STATUTORY_SICK_DAYS} step="0.5" required value={entitlement} onChange={(e) => setEntitlement(e.target.value)} disabled={saving} />
            <small className="field-hint">
              At least the statutory {STATUTORY_SICK_DAYS} days. The whole allowance is available once someone has 13 weeks&apos; service, and it
              resets on 1 January. Sick days beyond it, or before 13 weeks, are booked as unpaid leave.
            </small>
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Search + team filter from the Leave management header, applied by each tab.
type LeaveFilter = {
  active: boolean;
  matches: (employeeId: string, name: string, ...extra: Array<string | null | undefined>) => boolean;
};

// Empty state when rows exist but the type/search/team filters hide them all.
function LeaveFilteredEmpty({ what, typeFilter, filter }: { what: string; typeFilter: LeaveTypeFilterValue; filter: LeaveFilter }) {
  return filter.active ? (
    <EmptyPanel icon="search" title="No one matches these filters" note="Try another name, team or leave type." />
  ) : (
    <EmptyPanel icon="calendar" title={`No ${what} ${leaveTypeFilterLabel(typeFilter)}`} note="Try another leave type." />
  );
}

function Leaves({
  setNotice,
  isHrAdmin,
  isManager,
  isTeamLead,
  currentUserId,
}: NoticeProps & { isHrAdmin: boolean; isManager: boolean; isTeamLead: boolean; currentUserId: string }) {
  const [view, setView] = useState<"requests" | "planner" | "upcoming" | "decided" | "sick" | "entitlements">("requests");
  // Shared by Requests / Upcoming / Decided so it sticks when switching tabs.
  const [typeFilter, setTypeFilter] = useState<LeaveTypeFilterValue>("all");
  // Search and team filter are shared by every tab too, so you can pick a
  // team (or type a name) once and flip between Requests, Sick leave, ...
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  // Former (deactivated) employees are left out of every leave tab unless
  // HR asks to see them, e.g. to look up an old request.
  const [includeFormer, setIncludeFormer] = useState(false);
  const [employees, setEmployees] = useState<Map<string, AdminEmployee>>(new Map());
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [peopleLoaded, setPeopleLoaded] = useState(false);
  const showTabs = isHrAdmin || isManager || isTeamLead;

  useEffect(() => {
    // RLS limits both lists to what the viewer may see; only used for filtering.
    Promise.all([listEmployees(), listTeams()])
      .then(([e, t]) => {
        setEmployees(new Map(e.map((x) => [x.id, x])));
        setTeams(t);
      })
      .catch(() => undefined)
      .finally(() => setPeopleLoaded(true));
  }, []);

  // Name, employee code or team name (typing "Transport" finds that team),
  // plus any extra text a tab wants searchable, e.g. the leave type.
  const filter: LeaveFilter = {
    active: search.trim() !== "" || teamFilter !== "",
    matches: (employeeId, name, ...extra) => {
      const employee = employees.get(employeeId);
      return (
        (includeFormer || employee?.active !== false) &&
        matchesTeam(teamFilter, employee?.teamId, teams) &&
        matchesSearch(search, name, employee?.employeeCode, employee?.teamName, ...extra)
      );
    },
  };
  // Only a manager (or HR) can revisit a decision -- a team lead can't undo
  // their own call, which is what the server enforces too.
  const canOverride = isHrAdmin || isManager;

  return (
    <>
      {showTabs && (
        <div className="module-tabs">
          <button className={view === "requests" ? "active" : ""} onClick={() => setView("requests")}>Requests</button>
          <button className={view === "planner" ? "active" : ""} onClick={() => setView("planner")}>Planner</button>
          <button className={view === "upcoming" ? "active" : ""} onClick={() => setView("upcoming")}>Upcoming leave</button>
          <button className={view === "decided" ? "active" : ""} onClick={() => setView("decided")}>Decided</button>
          <button className={view === "sick" ? "active" : ""} onClick={() => setView("sick")}>Sick leave</button>
          {isHrAdmin && (
            <button className={view === "entitlements" ? "active" : ""} onClick={() => setView("entitlements")}>Entitlements</button>
          )}
        </div>
      )}
      <div className="leave-filters">
        <div className="search-input">
          <Icon name="search" size={15} />
          <input
            type="search"
            placeholder="Search name, code or team"
            aria-label="Search name, code or team"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="team-select" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
          <option value="">All teams</option>
          <TeamFilterOptions teams={teams} />
          <option value="none">{NO_TEAM}</option>
        </select>
        {showTabs && view !== "planner" && (
          <label className="planner-only">
            <input type="checkbox" checked={includeFormer} onChange={(e) => setIncludeFormer(e.target.checked)} />
            Show former employees
          </label>
        )}
      </div>
      {(!showTabs || view === "requests" || view === "planner" || view === "upcoming" || view === "decided") && (
        <LeaveTypeFilter value={typeFilter} onChange={setTypeFilter} />
      )}
      {showTabs && view === "planner" ? (
        <LeavePlanner
          setNotice={setNotice}
          employees={peopleLoaded ? employees : null}
          typeFilter={typeFilter}
          filter={filter}
          isHrAdmin={isHrAdmin}
          isManager={isManager}
          currentUserId={currentUserId}
        />
      ) : showTabs && view === "upcoming" ? (
        <UpcomingLeave typeFilter={typeFilter} filter={filter} />
      ) : showTabs && view === "decided" ? (
        <DecidedLeave setNotice={setNotice} canOverride={canOverride} isHrAdmin={isHrAdmin} typeFilter={typeFilter} filter={filter} />
      ) : showTabs && view === "sick" ? (
        <SickLeaveReport setNotice={setNotice} isHrAdmin={isHrAdmin} filter={filter} />
      ) : isHrAdmin && view === "entitlements" ? (
        <LeaveEntitlements setNotice={setNotice} filter={filter} />
      ) : (
        <LeaveRequests setNotice={setNotice} isHrAdmin={isHrAdmin} currentUserId={currentUserId} typeFilter={typeFilter} filter={filter} />
      )}
    </>
  );
}

// -- Leave planner: a month calendar, one row per employee --

const PLANNER_TYPE_CLASS: Record<string, string> = { annual: "annual", medical: "medical", unpaid: "unpaid", other: "other" };

function monthStartOf(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

function shiftMonth(monthStart: string, delta: number) {
  const [y, m] = monthStart.split("-").map(Number);
  return toIsoDate(new Date(y, m - 1 + delta, 1));
}

function LeavePlanner({
  setNotice,
  employees,
  typeFilter,
  filter,
  isHrAdmin,
  isManager,
  currentUserId,
}: NoticeProps & {
  // null while the employee list is still loading.
  employees: Map<string, AdminEmployee> | null;
  typeFilter: LeaveTypeFilterValue;
  filter: LeaveFilter;
  isHrAdmin: boolean;
  isManager: boolean;
  currentUserId: string;
}) {
  const today = toIsoDate(new Date());
  const [month, setMonth] = useState(monthStartOf(today));
  const [leave, setLeave] = useState<RosterLeave[] | null>(null);
  const [holidays, setHolidays] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [onlyOnLeave, setOnlyOnLeave] = useState(false);
  // Double-clicking an empty day opens this (record_leave_for_employee:
  // HR for anyone, managers / team leads for the people they supervise).
  const [recording, setRecording] = useState<{ employee: AdminEmployee; date: string } | null>(null);
  // Clicking a coloured day opens that leave (details + cancel).
  const [viewing, setViewing] = useState<{ employee: AdminEmployee; leave: RosterLeave } | null>(null);
  // Mirrors cancel_leave_request: HR anyone, a manager their reports (the
  // planner only lists people they can see), a team lead only leave they
  // recorded. The server re-checks either way.
  const canCancel = (l: RosterLeave) => isHrAdmin || isManager || l.recordedBy === currentUserId;
  const [reloadKey, setReloadKey] = useState(0);

  const [y, m] = month.split("-").map(Number);
  const monthEnd = toIsoDate(new Date(y, m, 0));
  const days: string[] = [];
  for (let d = month; d <= monthEnd; d = addDays(d, 1)) days.push(d);
  const monthLabel = new Date(y, m - 1, 1).toLocaleDateString(APP_LOCALE, { month: "long", year: "numeric" });

  useEffect(() => {
    setLeave(null);
    setError(null);
    // RLS scopes leave to the viewer: HR sees everyone, managers and team
    // leads the people they supervise.
    Promise.all([listRosterLeave(month, monthEnd), listHolidaysBetween(month, monthEnd).catch(() => [])])
      .then(([l, h]) => {
        setLeave(l);
        setHolidays(new Map(h.map((x) => [x.date, x.name])));
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load leave for this month.")));
  }, [month, monthEnd, reloadKey]);

  // Employee|date -> the leave covering it. Approved wins over pending.
  const leaveOn = useMemo(() => {
    const map = new Map<string, RosterLeave>();
    for (const l of leave ?? []) {
      if (!matchesLeaveType(l.leaveType, typeFilter)) continue;
      const from = l.startsOn > month ? l.startsOn : month;
      const to = l.endsOn < monthEnd ? l.endsOn : monthEnd;
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const key = `${l.employeeId}|${d}`;
        const existing = map.get(key);
        if (!existing || (existing.status === "pending" && l.status === "approved")) map.set(key, l);
      }
    }
    return map;
  }, [leave, typeFilter, month, monthEnd]);

  const withLeave = new Set([...leaveOn.keys()].map((k) => k.split("|")[0]));
  const offToday = new Set(
    [...leaveOn.entries()].filter(([k, l]) => k.endsWith(`|${today}`) && l.status === "approved").map(([k]) => k.split("|")[0]),
  );

  const people = [...(employees?.values() ?? [])]
    .filter((e) => e.active && e.role !== "kiosk")
    .filter((e) => filter.matches(e.id, e.fullName))
    .filter((e) => !onlyOnLeave || withLeave.has(e.id))
    .sort((a, b) => compareTeams(a.teamName, b.teamName) || a.fullName.localeCompare(b.fullName));

  const isWeekend = (d: string) => {
    const day = new Date(`${d}T00:00:00`).getDay();
    return day === 0 || day === 6;
  };

  let previousTeam: string | null | undefined;
  return (
    <>
      <div className="planner-toolbar">
        <div className="planner-nav">
          <button className="icon-action" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" title="Previous month">
            <Icon name="chevronLeft" size={16} />
          </button>
          <b>{monthLabel}</b>
          <button className="icon-action" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month" title="Next month">
            <Icon name="chevronRight" size={16} />
          </button>
          {month !== monthStartOf(today) && (
            <button className="outline-button" onClick={() => setMonth(monthStartOf(today))}>This month</button>
          )}
        </div>
        <label className="planner-only">
          <input type="checkbox" checked={onlyOnLeave} onChange={(e) => setOnlyOnLeave(e.target.checked)} />
          Only people with leave this month
        </label>
      </div>
      <div className="admin-stats">
        <Stat label="Off today" value={month === monthStartOf(today) ? String(offToday.size) : "—"} note="Approved leave today" />
        <Stat label="With leave this month" value={String(people.filter((p) => withLeave.has(p.id)).length)} note={monthLabel} />
        <Stat label="Employees shown" value={String(people.length)} note={filter.active ? "Matching your filters" : "Everyone you can see"} />
      </div>
      <div className="planner-legend">
        <span><i className="planner-swatch annual" /> Annual</span>
        <span><i className="planner-swatch medical" /> Sick</span>
        <span><i className="planner-swatch unpaid" /> Unpaid</span>
        <span><i className="planner-swatch other" /> Other</span>
        <span><i className="planner-swatch pending" /> Pending approval</span>
        <span><i className="planner-swatch holiday" /> Bank holiday</span>
        <span className="planner-hint">Click a coloured day to view or cancel it · double-click an empty day to record leave</span>
      </div>
      {viewing && (
        <PlannerLeaveDetailsModal
          employee={viewing.employee}
          leave={viewing.leave}
          canCancel={canCancel(viewing.leave)}
          onClose={() => setViewing(null)}
          onCancelled={(message) => {
            setViewing(null);
            setNotice(message);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
      {recording && (
        <PlannerLeaveModal
          employee={recording.employee}
          date={recording.date}
          onClose={() => setRecording(null)}
          onSaved={(message) => {
            setRecording(null);
            setNotice(message);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !leave || !employees ? (
        <LoadingPanel />
      ) : people.length === 0 ? (
        <EmptyPanel
          icon="calendar"
          title={onlyOnLeave ? `No one has leave in ${monthLabel}` : "No one matches these filters"}
          note={onlyOnLeave ? "Untick the box to see everyone, or try another month." : "Try another name or team."}
        />
      ) : (
        <section className="panel planner-panel">
          <div className="planner-grid" role="grid" aria-label={`Leave planner, ${monthLabel}`} style={{ "--planner-days": days.length } as React.CSSProperties}>
            <div className="planner-row planner-head" role="row">
              <span role="columnheader" className="planner-name">Employee</span>
              {days.map((d) => {
                const holiday = holidays.get(d);
                return (
                  <span
                    key={d}
                    role="columnheader"
                    className={`planner-day${isWeekend(d) ? " weekend" : ""}${holiday ? " holiday" : ""}${d === today ? " today" : ""}`}
                    title={holiday ? `Bank holiday: ${holiday}` : undefined}
                  >
                    {new Date(`${d}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: "narrow" })}
                    <small>{Number(d.slice(8))}</small>
                  </span>
                );
              })}
            </div>
            {people.map((person) => {
              const header =
                previousTeam === undefined || person.teamName !== previousTeam ? (
                  <div className="planner-team" role="row">
                    <b>{person.teamName ?? NO_TEAM}</b>
                  </div>
                ) : null;
              previousTeam = person.teamName;
              return (
                <Fragment key={person.id}>
                  {header}
                  <div className={`planner-row${offToday.has(person.id) ? " off-today" : ""}`} role="row">
                    <span role="rowheader" className="planner-name" title={person.fullName}>
                      {person.fullName}
                      {offToday.has(person.id) && <em className="pill pending">Off today</em>}
                    </span>
                    {days.map((d) => {
                      const l = leaveOn.get(`${person.id}|${d}`);
                      const holiday = holidays.get(d);
                      const classes = [
                        "planner-cell",
                        isWeekend(d) ? "weekend" : "",
                        holiday ? "holiday" : "",
                        d === today ? "today" : "",
                        l ? `on-leave ${PLANNER_TYPE_CLASS[l.leaveType] ?? "other"}${l.status === "pending" ? " pending" : ""}` : "",
                      ]
                        .filter(Boolean)
                        .join(" ");
                      const title = l
                        ? `${person.fullName}: ${leaveTypeLabel(l.leaveType)} leave${l.status === "pending" ? " (pending approval)" : ""}, ${formatDate(l.startsOn)} – ${formatDate(l.endsOn)}${l.note ? ` · ${l.note}` : ""}`
                        : holiday
                          ? `Bank holiday: ${holiday}`
                          : undefined;
                      return (
                        <span
                          key={d}
                          role="gridcell"
                          className={`${classes}${l ? "" : " can-add"}`}
                          title={
                            l
                              ? `${title} · click for details`
                              : (title ? `${title} · ` : "") + `${person.fullName}, ${formatDate(d)}: double-click to record leave`
                          }
                          onClick={l ? () => setViewing({ employee: person, leave: l }) : undefined}
                          onDoubleClick={l ? undefined : () => setRecording({ employee: person, date: d })}
                        />
                      );
                    })}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

// One leave booking, opened by clicking it in the Planner, with Cancel. The
// cancel goes through cancel_leave_request like the Decided tab's: approved
// days go back to the balance, a pending request is simply withdrawn, and the
// reason is added to the request's note. It cancels the whole booking --
// for a multi-day booking where some days stay, re-record those afterwards.
function PlannerLeaveDetailsModal({
  employee,
  leave,
  canCancel,
  onClose,
  onCancelled,
}: {
  employee: AdminEmployee;
  leave: RosterLeave;
  canCancel: boolean;
  onClose: () => void;
  onCancelled: (message: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const single = leave.startsOn === leave.endsOn;
  const when = single ? formatDate(leave.startsOn) : `${formatDate(leave.startsOn)} – ${formatDate(leave.endsOn)}`;
  const approved = leave.status === "approved";

  async function handleCancel() {
    setError(null);
    setSaving(true);
    try {
      await cancelLeaveRequest(leave.id, reason);
      onCancelled(
        approved
          ? `${employee.fullName}'s ${leaveTypeLabel(leave.leaveType).toLowerCase()} leave (${when}) was cancelled and the days returned to their balance.`
          : `${employee.fullName}'s leave request (${when}) was withdrawn.`,
      );
    } catch (err) {
      setError(errorMessage(err, "Couldn't cancel the leave."));
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{employee.fullName}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <div className="admin-login-form">
          <dl className="leave-details">
            <dt>Leave</dt>
            <dd>{leaveTypeLabel(leave.leaveType)}</dd>
            <dt>Dates</dt>
            <dd>{when}</dd>
            <dt>Status</dt>
            <dd><span className={`pill ${leaveStatusClass(leave.status)}`}>{approved ? "Approved" : "Pending approval"}</span></dd>
            {leave.note && (
              <>
                <dt>Note</dt>
                <dd className="pre-wrap">{leave.note}</dd>
              </>
            )}
          </dl>
          {canCancel ? (
            <>
              <h3 className="form-section">Cancel this leave</h3>
              <p className="muted">
                {approved
                  ? "The days go back to their balance."
                  : "The request is withdrawn; no days were taken off their balance."}
                {!single && ` This cancels the whole booking (${when}). To keep some of the days, record them again afterwards by double-clicking them.`}
              </p>
              <label>
                Reason <span className="field-optional">optional</span>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} rows={2} placeholder="e.g. Came in to work after all" />
                <small className="field-hint">Saved on the request, with your name.</small>
              </label>
            </>
          ) : (
            <p className="muted">Only HR, their manager or whoever recorded this leave can cancel it.</p>
          )}
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Close</button>
            {canCancel && (
              <button type="button" className="outline-button danger-outline" onClick={handleCancel} disabled={saving}>
                {saving ? "Cancelling…" : approved ? "Cancel leave" : "Withdraw request"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Record leave for one person straight from the Planner, e.g. a day they were
// off that HR agreed to pay as annual leave. Same RPC and rules as the
// Roster's "Leave" option: balance and service checks, overlapping leave
// refused, their shifts that day removed, recorded under the caller's name.
function PlannerLeaveModal({
  employee,
  date,
  onClose,
  onSaved,
}: {
  employee: AdminEmployee;
  date: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [leaveType, setLeaveType] = useState("annual");
  const [startsOn, setStartsOn] = useState(date);
  const [endsOn, setEndsOn] = useState(date);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!startsOn || !endsOn || endsOn < startsOn) return setError("The last day must be on or after the first.");
    setError(null);
    setSaving(true);
    try {
      const status = await recordLeaveForEmployee(employee.id, leaveType, startsOn, endsOn, note);
      const when = startsOn === endsOn ? formatDate(startsOn) : `${formatDate(startsOn)} – ${formatDate(endsOn)}`;
      if (leaveType === "medical") {
        onSaved(`Sick leave recorded for ${employee.fullName} (${when}). It stays pending until their medical certificate is uploaded and it's approved.`);
      } else if (status === "pending") {
        onSaved(`${leaveTypeLabel(leaveType)} leave recorded for ${employee.fullName} (${when}), but it takes their balance below zero, so it's waiting for HR to approve.`);
      } else {
        onSaved(`${leaveTypeLabel(leaveType)} leave recorded for ${employee.fullName} (${when}).`);
      }
    } catch (err) {
      setError(errorMessage(err, "Couldn't record the leave."));
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Record leave for {employee.fullName}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Leave type
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} disabled={saving}>
              {leaveTypeOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            First day
            <DateInput
              required
              value={startsOn}
              onChange={(value) => {
                setStartsOn(value);
                if (endsOn < value) setEndsOn(value);
              }}
              disabled={saving}
            />
          </label>
          <label>
            Last day
            <DateInput required value={endsOn} min={startsOn} onChange={setEndsOn} disabled={saving} />
            <small className="field-hint">Weekends and bank holidays in the range aren&apos;t counted.</small>
          </label>
          <label>
            Note <span className="field-optional">optional</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} rows={2} placeholder="e.g. Was off, agreed to use annual leave (paid)" />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Record leave"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DecidedLeave({
  setNotice,
  canOverride,
  isHrAdmin,
  typeFilter,
  filter,
}: NoticeProps & { canOverride: boolean; isHrAdmin: boolean; typeFilter: LeaveTypeFilterValue; filter: LeaveFilter }) {
  const [rows, setRows] = useState<AdminLeaveRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Newest decisions first; "Show older" raises this. Searching only looks
  // through what's loaded, so older requests need it (or the Planner).
  const [limit, setLimit] = useState(100);

  function load() {
    listReviewedLeaveRequests(limit)
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load decided leave requests.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);
  const hasOlder = (rows?.length ?? 0) >= limit;

  async function cancel(row: AdminLeaveRequest) {
    const refunds = row.status === "approved";
    const reason = window.prompt(
      `Cancel ${row.employeeName}'s ${row.leaveType} leave (${formatDate(row.startsOn)} – ${formatDate(row.endsOn)})?` +
        (refunds ? "\n\nThe days go back to their balance." : "\n\nThis was rejected, so no days change hands.") +
        "\n\nOptional reason for the record:",
      "",
    );
    if (reason === null) return;
    setBusyId(row.id);
    try {
      await cancelLeaveRequest(row.id, reason);
      setNotice(
        refunds
          ? `${row.employeeName}'s leave was cancelled and the days returned to their balance.`
          : `${row.employeeName}'s leave request was cancelled.`,
      );
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't cancel the request."));
    } finally {
      setBusyId(null);
    }
  }

  async function override(row: AdminLeaveRequest, status: "approved" | "rejected") {
    const verb = status === "approved" ? "Approve" : "Reject";
    if (!window.confirm(`${verb} ${row.employeeName}'s ${row.leaveType} leave instead? This reverses the earlier decision and adjusts their balance.`)) return;
    setBusyId(row.id);
    try {
      await reviewLeaveRequest(row.id, status);
      setNotice(`${row.employeeName}'s leave request is now ${status}.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't change the decision."));
    } finally {
      setBusyId(null);
    }
  }

  const visible = (rows ?? []).filter((r) => matchesLeaveType(r.leaveType, typeFilter) && filter.matches(r.employeeId, r.employeeName));

  return error ? (
    <ErrorState message={error} />
  ) : !rows ? (
    <LoadingPanel />
  ) : rows.length === 0 ? (
    <EmptyPanel icon="calendar" title="Nothing decided yet" note="Approved and rejected requests appear here." />
  ) : visible.length === 0 ? (
    <>
      <LeaveFilteredEmpty what="decided" typeFilter={typeFilter} filter={filter} />
      {hasOlder && (
        <div className="load-older">
          <button className="outline-button" onClick={() => setLimit((n) => n + 200)}>Search older decisions too</button>
        </div>
      )}
    </>
  ) : (
    <section className="panel">
      <div className="panel-title">
        <h2>Decided requests</h2>
        {canOverride && <span className="filter">You can reverse a decision</span>}
      </div>
      <div className="table-head"><b>Employee</b><b>Leave type</b><b>Dates</b><b>{canOverride ? "Decision" : "Status"}</b></div>
      {visible.map((row) => (
        <div className="table-row" key={row.id}>
          <span>{row.employeeName}</span>
          <span>{leaveTypeLabel(row.leaveType)}</span>
          <span>{formatDate(row.startsOn)} – {formatDate(row.endsOn)}</span>
          {canOverride || isHrAdmin ? (
            <span className="row-actions">
              <span className={`pill ${leaveStatusClass(row.status)}`}>{row.status}</span>
              {row.leaveType === "medical" && (
                <MedicalCertificateControl
                  employeeId={row.employeeId}
                  requestId={row.id}
                  path={row.medicalCertificatePath}
                  onUploaded={load}
                  setNotice={setNotice}
                />
              )}
              {canOverride && (
                <button
                  className={`icon-action ${row.status === "approved" ? "reject" : "approve"}`}
                  disabled={busyId === row.id}
                  onClick={() => override(row, row.status === "approved" ? "rejected" : "approved")}
                  aria-label={`Change ${row.employeeName}'s leave to ${row.status === "approved" ? "rejected" : "approved"}`}
                  title={row.status === "approved" ? "Reverse to rejected" : "Reverse to approved"}
                >
                  <Icon name="swap" size={15} />
                </button>
              )}
              {isHrAdmin && (
                <button
                  className="icon-action reject"
                  disabled={busyId === row.id}
                  onClick={() => cancel(row)}
                  aria-label={`Cancel ${row.employeeName}'s leave`}
                  title={row.status === "approved" ? "Cancel and return the days" : "Cancel this request"}
                >
                  <Icon name="trash" size={15} />
                </button>
              )}
            </span>
          ) : (
            <span className={`pill ${leaveStatusClass(row.status)}`}>{row.status}</span>
          )}
        </div>
      ))}
      {hasOlder && (
        <div className="load-older">
          <span className="muted">Showing the {rows.length} most recently entered decisions.</span>
          <button className="outline-button" onClick={() => setLimit((n) => n + 200)}>Show older</button>
        </div>
      )}
    </section>
  );
}

function UpcomingLeave({ typeFilter, filter }: { typeFilter: LeaveTypeFilterValue; filter: LeaveFilter }) {
  const [rows, setRows] = useState<AdminLeaveRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listUpcomingLeave()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load upcoming leave.")));
  }, []);

  const visible = (rows ?? []).filter((r) => matchesLeaveType(r.leaveType, typeFilter) && filter.matches(r.employeeId, r.employeeName));

  return error ? (
    <ErrorState message={error} />
  ) : !rows ? (
    <LoadingPanel />
  ) : rows.length === 0 ? (
    <EmptyPanel icon="calendar" title="No upcoming leave" note="Approved and pending leave from today onward will appear here." />
  ) : visible.length === 0 ? (
    <LeaveFilteredEmpty what="upcoming" typeFilter={typeFilter} filter={filter} />
  ) : (
    <section className="panel">
      <div className="table-head"><b>Employee</b><b>Leave type</b><b>Dates</b><b>Status</b></div>
      {visible.map((row) => (
        <div className="table-row" key={row.id}>
          <span>{row.employeeName}</span>
          <span>{leaveTypeLabel(row.leaveType)}</span>
          <span>{formatDate(row.startsOn)} – {formatDate(row.endsOn)}</span>
          <span className={`pill ${leaveStatusClass(row.status)}`}>{row.status}</span>
        </div>
      ))}
    </section>
  );
}

// View or add the doctor's certificate on a sick leave request. Approval needs
// one (review_leave_request refuses without it), so it sits beside the decision.
function MedicalCertificateControl({
  employeeId,
  requestId,
  path,
  onUploaded,
  setNotice,
}: NoticeProps & { employeeId: string; requestId: string; path: string | null; onUploaded: () => void }) {
  const [busy, setBusy] = useState(false);

  async function view() {
    if (!path) return;
    // Open the tab synchronously so popup blockers allow it, then point it at the signed URL.
    const tab = window.open("about:blank", "_blank");
    try {
      const url = await getMedicalCertificateUrl(path);
      if (tab) tab.location.href = url;
    } catch (err) {
      tab?.close();
      setNotice(errorMessage(err, "Couldn't open the certificate."));
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      await uploadMedicalCertificate(employeeId, requestId, file);
      setNotice("Medical certificate added.");
      onUploaded();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't upload the certificate."));
    } finally {
      setBusy(false);
    }
  }

  return path ? (
    <button className="icon-action" onClick={view} aria-label="View medical certificate" title="View medical certificate">
      <Icon name="download" size={15} />
    </button>
  ) : (
    <label className="icon-action file-button" aria-label="Upload medical certificate" title="No medical certificate yet: upload it to allow approval">
      <Icon name={busy ? "spinner" : "upload"} size={15} />
      <input
        type="file"
        accept={CERTIFICATE_ACCEPT}
        disabled={busy}
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

function LeaveRequests({
  setNotice,
  isHrAdmin,
  currentUserId,
  typeFilter,
  filter,
}: NoticeProps & { isHrAdmin: boolean; currentUserId: string; typeFilter: LeaveTypeFilterValue; filter: LeaveFilter }) {
  const [rows, setRows] = useState<AdminLeaveRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [myBalance, setMyBalance] = useState<LeaveBalance | null>(null);
  const [myRequests, setMyRequests] = useState<LeaveRequestRecord[] | null>(null);
  const [annualAvailable, setAnnualAvailable] = useState<Map<string, number>>(new Map());

  async function load() {
    try {
      const [data, available] = await Promise.all([
        listPendingLeaveRequests(),
        // Only used to flag requests that go below zero; the list works without it.
        listAnnualLeaveAvailable().catch(() => new Map<string, number>()),
      ]);
      setRows(data);
      setAnnualAvailable(available);
    } catch (err) {
      setError(errorMessage(err, "Couldn't load leave requests."));
    }
  }

  // Balance after approving this annual request, if that's below zero.
  function balanceAfter(row: AdminLeaveRequest): number | null {
    if (row.leaveType !== "annual") return null;
    const available = annualAvailable.get(row.employeeId);
    if (available === undefined) return null;
    const after = available - row.workingDays;
    return after < 0 ? after : null;
  }

  async function loadMine() {
    try {
      const [balances, requests] = await Promise.all([getLeaveBalances(), getLeaveRequests()]);
      setMyBalance(balances.find((b) => b.leaveType === "annual") ?? null);
      setMyRequests(requests);
    } catch {
      setMyRequests([]);
    }
  }

  useEffect(() => {
    load();
    loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visiblePending = (rows ?? []).filter((r) => matchesLeaveType(r.leaveType, typeFilter) && filter.matches(r.employeeId, r.employeeName));

  async function decide(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    try {
      await reviewLeaveRequest(id, status);
      setNotice(`Leave request ${status}.`);
      await load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the request."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Toolbar action="Request leave" onAction={() => setShowRequestModal(true)} />
      {showRequestModal && (
        <RequestLeaveModal
          onClose={() => setShowRequestModal(false)}
          onSaved={() => {
            setShowRequestModal(false);
            setNotice(isHrAdmin ? "Leave request submitted." : "Leave request submitted for HR approval.");
            load();
            loadMine();
          }}
        />
      )}
      <section className="panel">
        <div className="panel-title"><h2>My leave</h2></div>
        <div className="admin-stats">
          <Stat label="Days earned" value={myBalance ? formatDaysValue(myBalance.earned) : "0"} note={myBalance ? `Of ${formatDaysValue(myBalance.entitlement)} annual` : "No entitlement set"} />
          <Stat label="Days used" value={myBalance ? formatDaysValue(myBalance.used) : "0"} note="This leave year" />
          <Stat label="Available" value={myBalance ? formatDaysValue(myBalance.earned - myBalance.used) : "0"} note="To book now" />
        </div>
        {myRequests === null ? (
          <LoadingPanel />
        ) : myRequests.length === 0 ? (
          <p className="muted small">No leave requests yet.</p>
        ) : (
          <div>
            <div className="table-head"><b>Leave type</b><b>Dates</b><b>Status</b></div>
            {myRequests.map((request) => (
              <div className="table-row" key={request.id}>
                <span className="capitalize">{request.leaveType}</span>
                <span>{formatDate(request.startsOn)} – {formatDate(request.endsOn)}</span>
                <span className={`pill ${leaveStatusClass(request.status)}`}>{request.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="admin-stats">
        <Stat label="Pending requests" value={String(rows?.length ?? 0)} note="Needs a decision" />
      </div>
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="calendar" title="No pending leave requests" note="New requests will appear here for review." />
      ) : visiblePending.length === 0 ? (
        <LeaveFilteredEmpty what="pending" typeFilter={typeFilter} filter={filter} />
      ) : (
        <section className="panel">
          <div className="table-head"><b>Employee</b><b>Leave type</b><b>Dates</b><b className="actions-head">Actions</b></div>
          {visiblePending.map((row) => {
            const isOwnRequest = !isHrAdmin && row.employeeId === currentUserId;
            const after = balanceAfter(row);
            const needsHr = after !== null && !isHrAdmin;
            return (
              <div className="table-row" key={row.id}>
                <span>{row.employeeName}</span>
                <span className="leave-type-cell">
                  {leaveTypeLabel(row.leaveType)}
                  {after !== null && (
                    <span className="pill danger" title="Approving this takes their annual leave below zero. Only HR can approve it.">
                      Balance after: {formatLeaveDays(after)}
                    </span>
                  )}
                </span>
                <span>{formatDate(row.startsOn)} – {formatDate(row.endsOn)}</span>
                {isOwnRequest ? (
                  <span className="row-actions">
                    {row.leaveType === "medical" && (
                      <MedicalCertificateControl
                        employeeId={row.employeeId}
                        requestId={row.id}
                        path={row.medicalCertificatePath}
                        onUploaded={load}
                        setNotice={setNotice}
                      />
                    )}
                    <span className="pill pending">Awaiting HR approval</span>
                  </span>
                ) : (
                  <span className="row-actions">
                    {row.leaveType === "medical" && (
                      <MedicalCertificateControl
                        employeeId={row.employeeId}
                        requestId={row.id}
                        path={row.medicalCertificatePath}
                        onUploaded={load}
                        setNotice={setNotice}
                      />
                    )}
                    <button
                      className="icon-action approve"
                      disabled={busyId === row.id || (row.leaveType === "medical" && !row.medicalCertificatePath) || needsHr}
                      onClick={() => decide(row.id, "approved")}
                      aria-label="Approve"
                      title={
                        row.leaveType === "medical" && !row.medicalCertificatePath
                          ? "Needs a medical certificate before it can be approved"
                          : needsHr
                            ? "Takes their annual leave below zero, so only HR can approve it"
                            : "Approve"
                      }
                    >
                      <Icon name="check" size={15} />
                    </button>
                    <button className="icon-action reject" disabled={busyId === row.id} onClick={() => decide(row.id, "rejected")} aria-label="Reject">
                      <Icon name="x" size={15} />
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}

function RequestLeaveModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [leaveType, setLeaveType] = useState<LeaveRequestInput["leaveType"]>("annual");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!startsOn || !endsOn) {
      setError("Choose a start and end date.");
      return;
    }
    if (endsOn < startsOn) {
      setError("End date must be on or after the start date.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await submitLeaveRequest({ leaveType, startsOn, endsOn, note: note || undefined });
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Couldn't submit the leave request."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Request leave</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Leave type
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveRequestInput["leaveType"])} disabled={saving}>
              {leaveTypeOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Starts on
            <DateInput required value={startsOn} onChange={setStartsOn} disabled={saving} />
          </label>
          <label>
            Ends on
            <DateInput required value={endsOn} onChange={setEndsOn} disabled={saving} />
          </label>
          <label>
            Note (optional)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} rows={2} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Submitting…" : "Submit request"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const leaveTypeOptions: Array<[string, string]> = [
  ["annual", "Annual"],
  ["medical", "Sick / medical"],
  ["unpaid", "Unpaid"],
  ["other", "Other"],
];

// "leave" is what who_is_on_leave_today() shows for sick leave of people outside the caller's scope.
const leaveTypeLabel = (type: string) => leaveTypeOptions.find(([value]) => value === type)?.[1] ?? (type === "leave" ? "On leave" : type);

// Days to at most 2 decimals, without trailing zeros: 17, 4.3, 11.67.
const formatLeaveDays = (days: number) => String(Math.round(days * 100) / 100);

function LeaveEntitlements({ setNotice, filter }: NoticeProps & { filter: LeaveFilter }) {
  const [rows, setRows] = useState<AdminLeaveBalance[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AdminLeaveBalance | null>(null);
  // Approved leave still to come, per `${employeeId}:${leaveType}`. Optional:
  // without it every row shows 0 booked and "Available now" = "After booked".
  const [booked, setBooked] = useState<Map<string, number>>(new Map());

  function load() {
    const today = toIsoDate(new Date());
    Promise.all([listLeaveBalances(), listBookedFutureLeave(today).catch(() => new Map<string, number>())])
      .then(([balances, future]) => {
        setBooked(future);
        setRows(balances);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load leave entitlements.")));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <Toolbar action="Set entitlement" onAction={() => setShowModal(true)} />
      {(showModal || editing) && (
        <SetEntitlementModal
          existing={editing}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={(employeeName) => {
            setShowModal(false);
            setEditing(null);
            setNotice(`Entitlement saved for ${employeeName}.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="calendar" title="No entitlements set" note="Set entitlements for employees and managers so their leave balances show up correctly." />
      ) : (
        <section className="panel">
          {/* "Available now" = earned so far (including any imported opening
              balance) minus leave already taken. "After booked" also takes off
              approved leave still to come -- what's left once it's been taken,
              at today's accrual. "Yearly allowance" accrues 1/12 on the last
              day of each month until the reset (1 April). Sick leave is the full
              allowance once qualified, resetting on 1 January. */}
          <div className="table-head ent-cols">
            <b>Employee</b><b>Leave type</b>
            <b title="Earned so far minus leave already taken">Available now</b>
            <b title="Available now minus approved leave still to come">After booked</b>
            <b>Earned so far</b>
            <b title="Approved leave up to and including today">Taken</b>
            <b title="Approved leave after today">Booked</b>
            <b>Yearly allowance</b>
            <b className="actions-head">Edit</b>
          </div>
          {rows
            .filter((row) => filter.matches(row.employeeId, row.employeeName, leaveTypeLabel(row.leaveType)))
            .sort((a, b) => a.employeeName.localeCompare(b.employeeName) || a.leaveType.localeCompare(b.leaveType))
            .map((row) => {
              // Never more than "used": a manual edit of used can make it smaller
              // than the approved requests add up to.
              const future = Math.min(booked.get(`${row.employeeId}:${row.leaveType}`) ?? 0, Math.max(row.used, 0));
              const taken = row.used - future;
              const availableNow = row.earned - taken;
              const afterBooked = row.earned - row.used;
              return (
                <div className="table-row ent-cols" key={row.id}>
                  <span>{row.employeeName}</span>
                  <span>{leaveTypeLabel(row.leaveType)}</span>
                  <span><b className={availableNow < 0 ? "under-hours" : undefined}>{formatLeaveDays(availableNow)}</b></span>
                  <span>
                    <span className={afterBooked < 0 ? "under-hours" : undefined}>{formatLeaveDays(afterBooked)}</span>
                    {afterBooked < 0 && <em className="asset-sub">Booked beyond what&apos;s earned</em>}
                  </span>
                  <span>{formatLeaveDays(row.earned)}</span>
                  <span>{formatLeaveDays(taken)}</span>
                  <span>{future > 0 ? formatLeaveDays(future) : "—"}</span>
                  <span>{formatLeaveDays(row.entitlement)}</span>
                  <span className="row-actions">
                    <button className="icon-action" onClick={() => setEditing(row)} aria-label={`Edit ${row.employeeName} ${leaveTypeLabel(row.leaveType)}`} title="Edit">
                      <Icon name="edit" size={15} />
                    </button>
                  </span>
                </div>
              );
            })}
        </section>
      )}
    </>
  );
}

function SetEntitlementModal({
  existing,
  onClose,
  onSaved,
}: {
  // When editing a row from the table: person and leave type are fixed and the
  // current figures are pre-filled.
  existing?: AdminLeaveBalance | null;
  onClose: () => void;
  onSaved: (employeeName: string) => void;
}) {
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [employeeId, setEmployeeId] = useState(existing?.employeeId ?? "");
  const [leaveType, setLeaveType] = useState(existing?.leaveType ?? "annual");
  const [entitlement, setEntitlement] = useState(existing ? formatLeaveDays(existing.entitlement) : "");
  // Blank = leave the current balance alone and only change the allowance.
  const [remaining, setRemaining] = useState(existing ? formatLeaveDays(existing.earned - existing.used) : "");
  // Editing an existing row only. Changing "used" keeps "earned so far" fixed
  // and recalculates "remaining" (earned - used); HR can still override it.
  const [used, setUsed] = useState(existing ? formatLeaveDays(existing.used) : "");
  const canSetRemaining = leaveType !== "unpaid";

  function handleUsedChange(next: string) {
    setUsed(next);
    const n = Number(next);
    if (existing && canSetRemaining && next.trim() !== "" && Number.isFinite(n)) {
      setRemaining(formatLeaveDays(existing.earned - n));
    }
  }
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listEmployees()
      .then((data) => setEmployees(data.filter((e) => e.active)))
      .catch(() => setEmployees([]));
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setError("Choose an employee.");
      return;
    }
    const value = Number(entitlement);
    if (!Number.isFinite(value) || value < 0) {
      setError("Enter a valid number of days.");
      return;
    }
    const remainingValue = remaining.trim() === "" ? null : Number(remaining);
    const usedValue = existing ? Number(used) : 0;
    if (existing && (used.trim() === "" || !Number.isFinite(usedValue) || usedValue < 0)) {
      setError("Used days must be zero or more.");
      return;
    }
    // What earned - used already gives. It can be negative (someone who took
    // more than they'd earned); leaving it untouched must still save.
    const implied = existing ? Number(formatLeaveDays(existing.earned - usedValue)) : null;
    // Annual leave may go below zero (HR's call); other types can't.
    if (remainingValue !== null && (!Number.isFinite(remainingValue) || (remainingValue < 0 && leaveType !== "annual" && remainingValue !== implied))) {
      setError("Remaining days must be zero or more.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (existing) {
        // Send "remaining" only if it differs from what earned - used already
        // gives; otherwise keep the current adjustment so nothing drifts by rounding.
        await setLeaveBalance({
          employeeId,
          leaveType,
          entitlement: value,
          used: usedValue,
          remaining: canSetRemaining && remainingValue !== null && remainingValue !== implied ? remainingValue : null,
        });
        onSaved(existing.employeeName);
        return;
      }
      // New row (or an existing combination picked via "Set entitlement"):
      // set the balance only if HR filled in "remaining", otherwise just the allowance.
      if (canSetRemaining && remainingValue !== null) {
        await setOpeningLeaveBalance(employeeId, leaveType as "annual" | "medical" | "other", remainingValue as number, value);
      } else {
        await setLeaveEntitlement({ employeeId, leaveType, entitlement: value });
      }
      const employee = employees.find((e) => e.id === employeeId);
      onSaved(employee?.fullName ?? "employee");
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the entitlement."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{existing ? `${existing.employeeName} — ${leaveTypeLabel(existing.leaveType)}` : "Set entitlement"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        {!existing && (
          <p className="muted small">Works for employees and managers alike. Setting an existing employee/leave type combination updates it.</p>
        )}
        <form className="admin-login-form" onSubmit={handleSubmit}>
          {!existing && (
          <>
          <label>
            Employee or manager
            <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={saving}>
              <option value="">Select a person</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.fullName}</option>
              ))}
            </select>
          </label>
          <label>
            Leave type
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} disabled={saving}>
              {leaveTypeOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          </>
          )}
          <label>
            Yearly allowance (days)
            <input type="number" min="0" step="0.5" required value={entitlement} onChange={(e) => setEntitlement(e.target.value)} disabled={saving} />
            <small className="field-hint">1/12 is added on the last day of each month worked, until the leave year resets on 1 April.</small>
          </label>
          {existing && (
            <label>
              Used (days)
              <input type="number" min="0" step="0.5" required value={used} onChange={(e) => handleUsedChange(e.target.value)} disabled={saving} />
              <small className="field-hint">Days already taken this leave year. Remaining updates to match.</small>
            </label>
          )}
          {canSetRemaining && (
            <label>
              Remaining today (days) {!existing && <span className="field-optional">optional</span>}
              <input type="number" step="0.01" value={remaining} onChange={(e) => setRemaining(e.target.value)} disabled={saving} />
              <small className="field-hint">
                What they can still book right now, e.g. carried over from your old records. Monthly accrual continues on top of it.
                {leaveType === "annual" && " Annual leave can be set below zero, e.g. -2 for days taken in advance."}
              </small>
            </label>
          )}
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const severityLabels: Record<DisciplinarySeverity, string> = {
  verbal_warning: "Verbal warning",
  written_warning: "Written warning",
  final_warning: "Final warning",
  suspension: "Suspension",
  termination_notice: "Termination notice",
};

const severityPillClass: Record<DisciplinarySeverity, string> = {
  verbal_warning: "",
  written_warning: "pending",
  final_warning: "danger",
  suspension: "danger",
  termination_notice: "danger",
};

function Disciplinary({ setNotice, canWithdraw }: NoticeProps & { canWithdraw: boolean }) {
  const [rows, setRows] = useState<AdminDisciplinaryAction[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    listDisciplinaryActions()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load disciplinary actions.")));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(row: AdminDisciplinaryAction) {
    if (!window.confirm(`Delete this ${severityLabels[row.severity].toLowerCase()} for ${row.employeeName}? This cannot be undone.`)) return;
    setBusyId(row.id);
    try {
      await deleteDisciplinaryAction(row.id);
      setNotice("Disciplinary record deleted.");
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the record."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Toolbar action="Issue action" onAction={() => setShowModal(true)} search={search} onSearch={setSearch} searchPlaceholder="Search employee or reason" />
      {showModal && (
        <IssueDisciplinaryModal
          onClose={() => setShowModal(false)}
          onIssued={() => {
            setShowModal(false);
            setNotice("Disciplinary action recorded.");
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="warning" title="No disciplinary actions" note="Actions you issue to employees will appear here." />
      ) : (
        <section className="panel">
          <div className={`table-head ${canWithdraw ? "cols-5" : ""}`}>
            <b>Employee</b><b>Severity</b><b>Reason</b><b>Date</b>{canWithdraw && <b></b>}
          </div>
          {rows.filter((row) => matchesSearch(search, row.employeeName, row.reason, severityLabels[row.severity])).map((row) => (
            <div className={`table-row ${canWithdraw ? "cols-5" : ""}`} key={row.id}>
              <span className="person-cell"><i className="person-dot">{row.employeeName[0]}</i><span className="person-name">{row.employeeName}</span></span>
              <span><span className={`pill ${severityPillClass[row.severity]}`}>{severityLabels[row.severity]}</span></span>
              <span>{row.reason}</span>
              <span>{formatDate(row.occurredOn)}</span>
              {canWithdraw && (
                <span className="row-actions">
                  <button className="icon-action reject" disabled={busyId === row.id} onClick={() => handleDelete(row)} aria-label={`Delete disciplinary record for ${row.employeeName}`}>
                    <Icon name="trash" size={15} />
                  </button>
                </span>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function IssueDisciplinaryModal({ onClose, onIssued }: { onClose: () => void; onIssued: () => void }) {
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [severity, setSeverity] = useState<DisciplinarySeverity>("verbal_warning");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listEmployees()
      .then((data) => setEmployees(data.filter((e) => e.active)))
      .catch(() => setEmployees([]));
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setError("Choose an employee.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await issueDisciplinaryAction({ employeeId, severity, reason, details, occurredOn });
      onIssued();
    } catch (err) {
      setError(errorMessage(err, "Couldn't record the action."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Issue disciplinary action</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">Only visible to HR and the employee's manager.</p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Employee
            <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={saving}>
              <option value="">Select an employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.fullName}</option>
              ))}
            </select>
          </label>
          <label>
            Severity
            <select value={severity} onChange={(e) => setSeverity(e.target.value as DisciplinarySeverity)} disabled={saving}>
              {Object.entries(severityLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <DateInput required value={occurredOn} onChange={setOccurredOn} disabled={saving} />
          </label>
          <label>
            Reason
            <input required value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} placeholder="e.g. Repeated late arrival" />
          </label>
          <label>
            Details (optional)
            <textarea value={details} onChange={(e) => setDetails(e.target.value)} disabled={saving} rows={3} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Issue action"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Holidays({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminHoliday[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  function load() {
    listAdminHolidays()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load holidays.")));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSeedNextYear() {
    setSeeding(true);
    try {
      const nextYear = new Date().getFullYear() + 1;
      await seedBankHolidays(nextYear);
      setNotice(`${nextYear} bank holidays seeded.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't seed next year's holidays."));
    } finally {
      setSeeding(false);
    }
  }

  async function handleDelete(holiday: AdminHoliday) {
    setBusyId(holiday.id);
    try {
      await deleteHoliday(holiday.id);
      setNotice(`${holiday.name} removed.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't remove the holiday."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="toolbar">
        <button className="outline-button" onClick={handleSeedNextYear} disabled={seeding}>
          <Icon name="calendar" size={15} /> {seeding ? "Seeding…" : `Seed ${new Date().getFullYear() + 1}`}
        </button>
        <button className="primary-admin" onClick={() => setShowModal(true)}><Icon name="plus" size={15} /> Add holiday</button>
      </div>
      {showModal && (
        <AddHolidayModal
          onClose={() => setShowModal(false)}
          onAdded={() => {
            setShowModal(false);
            setNotice("Holiday added.");
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="calendar" title="No holidays yet" note="Add a holiday, or seed the standard Irish bank holiday calendar." />
      ) : (
        <section className="panel">
          <div className="table-head"><b>Date</b><b>Name</b><b></b><b></b></div>
          {rows.map((row) => (
            <div className="table-row" key={row.id}>
              <span className={row.date < today ? "muted" : undefined}>{formatDate(row.date)}</span>
              <span>{row.name}</span>
              <span />
              <span className="row-actions">
                <button className="outline-button" disabled={busyId === row.id} onClick={() => handleDelete(row)}>
                  <Icon name="trash" size={14} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function AddHolidayModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await addHoliday(date, name);
      onAdded();
    } catch (err) {
      setError(errorMessage(err, "Couldn't add the holiday."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Add holiday</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Date
            <DateInput required value={date} onChange={setDate} disabled={saving} />
          </label>
          <label>
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} placeholder="e.g. Company closure day" />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Adding…" : "Add holiday"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}


// Postgres ISO day-of-week numbering (1 = Monday) to match the working_days
// column's default of {1,2,3,4,5}.
// ---- Work schedules: shift templates, roster, rotations, swaps ----

type ScheduleTab = "shifts" | "roster" | "rotations" | "calendar" | "swaps";

const SHIFT_COLORS = ["#232b6a", "#eb1948", "#1f9d5a", "#2b6cd6", "#b0740a", "#7c3aed", "#0e7490", "#6b7280"];

function WorkSchedules({ setNotice, isHrAdmin, isManager, currentUserId }: NoticeProps & { isHrAdmin: boolean; isManager: boolean; currentUserId: string }) {
  // Managers maintain shift templates too; team leads only use them.
  const canEditTemplates = isHrAdmin || isManager;
  const [tab, setTab] = useState<ScheduleTab>(isHrAdmin ? "shifts" : "roster");
  const [pendingSwaps, setPendingSwaps] = useState(0);

  useEffect(() => {
    listShiftSwaps()
      .then((rows) => setPendingSwaps(rows.filter((r) => r.status === "pending_approval").length))
      .catch(() => setPendingSwaps(0));
  }, [tab]);

  const tabs: Array<[ScheduleTab, string]> = [
    ...(canEditTemplates ? ([["shifts", "Shift templates"]] as Array<[ScheduleTab, string]>) : []),
    ["roster", "Roster"],
    ["rotations", "Shift rotations"],
    ["calendar", "Rotations calendar"],
    ["swaps", "Swap requests"],
  ];

  return (
    <>
      <div className="module-tabs">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
            {label}
            {key === "swaps" && pendingSwaps > 0 && <span className="tab-badge">{pendingSwaps}</span>}
          </button>
        ))}
      </div>
      {tab === "shifts" && canEditTemplates && <ShiftTemplates setNotice={setNotice} isHrAdmin={isHrAdmin} />}
      {tab === "roster" && <RosterView setNotice={setNotice} isHrAdmin={isHrAdmin} isManager={isManager} currentUserId={currentUserId} />}
      {tab === "rotations" && <RotationsView setNotice={setNotice} isHrAdmin={isHrAdmin} />}
      {tab === "calendar" && <RotationsCalendar />}
      {tab === "swaps" && <SwapRequestsAdmin setNotice={setNotice} onChanged={(n) => setPendingSwaps(n)} />}
    </>
  );
}

function templateHours(t: AdminWorkSchedule) {
  return shiftHours({ shiftDate: "2026-01-05", startsAt: t.startsAt, endsAt: t.endsAt, unpaidBreakMinutes: t.unpaidBreakMinutes });
}

function formatHours(hours: number) {
  return `${Math.round(hours * 100) / 100}h`;
}

// -- Shifts tab: templates + who uses which by default --

// HR and managers. Only HR can pick the company default or set who uses which
// template by default (enforced in 20261016_roster_leave_awareness.sql).
function ShiftTemplates({ setNotice, isHrAdmin }: NoticeProps & { isHrAdmin: boolean }) {
  const [rows, setRows] = useState<AdminWorkSchedule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminWorkSchedule | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  function load() {
    listWorkSchedules()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load shift templates.")));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(row: AdminWorkSchedule) {
    if (!window.confirm(`Delete the "${row.name}" template? Existing roster shifts keep their times; people using it as their default fall back to the team or company default.`)) return;
    setBusyId(row.id);
    try {
      await deleteWorkSchedule(row.id);
      setNotice(`Template "${row.name}" deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the template."));
    } finally {
      setBusyId(null);
    }
  }

  const visible = rows?.filter((r) => matchesSearch(search, r.name, r.branchName)) ?? null;

  return (
    <>
      <Toolbar action="Add template" onAction={() => setEditing("new")} search={search} onSearch={setSearch} searchPlaceholder="Search templates" />
      {editing && (
        <ShiftTemplateModal
          template={editing === "new" ? null : editing}
          canSetDefault={isHrAdmin}
          onClose={() => setEditing(null)}
          onSaved={(t) => {
            setEditing(null);
            setNotice(`Template "${t.name}" saved.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !visible ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        <EmptyPanel icon="swap" title="No shift templates" note="Create a template like 'Warehouse day 08:00–16:30' to build the roster from." />
      ) : (
        <div className="template-list">
          {visible.map((t) => (
            <section className="panel template-card" key={t.id} style={{ "--shift-color": t.color } as React.CSSProperties}>
              <div className="template-head">
                <span className="template-swatch" aria-hidden="true" />
                <div>
                  <h2>
                    {t.name} {t.isDefault && <span className="pill success">Company default</span>}
                  </h2>
                  <p className="muted small">{t.branchName ?? "All locations"}</p>
                </div>
                <span className="row-actions">
                  <button className="outline-button" onClick={() => setEditing(t)} disabled={busyId === t.id}>
                    <Icon name="edit" size={14} /> Edit
                  </button>
                  {(isHrAdmin || !t.isDefault) && (
                    <button className="icon-action reject" onClick={() => handleDelete(t)} disabled={busyId === t.id} aria-label={`Delete ${t.name}`}>
                      <Icon name="trash" size={15} />
                    </button>
                  )}
                </span>
              </div>
              <div className="template-chips">
                <span className="pill"><Icon name="calendar" size={12} /> {t.workingDays.length} working days</span>
                <span className="pill"><Icon name="clock" size={12} /> {formatShiftTime(t)} · {t.endsAt ? `${formatHours(templateHours(t))} paid` : "open-ended"}</span>
                {t.unpaidBreakMinutes > 0 && <span className="pill pending"><Icon name="utensils" size={12} /> {t.unpaidBreakMinutes} min break · unpaid</span>}
              </div>
              <div className="weekday-pills">
                {weekdayOptions.map(([day, label]) => (
                  <span key={day} className={t.workingDays.includes(day) ? "on" : ""}>{label}</span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {isHrAdmin && rows && rows.length > 0 && <ScheduleDefaults templates={rows} setNotice={setNotice} />}
    </>
  );
}

function ShiftTemplateModal({
  template,
  canSetDefault,
  onClose,
  onSaved,
}: {
  template: AdminWorkSchedule | null;
  canSetDefault: boolean;
  onClose: () => void;
  onSaved: (t: AdminWorkSchedule) => void;
}) {
  const [name, setName] = useState(template?.name ?? "");
  const [branchName, setBranchName] = useState(template?.branchName ?? "");
  const [startsAt, setStartsAt] = useState(template?.startsAt.slice(0, 5) ?? "09:00");
  const [endsAt, setEndsAt] = useState(template?.endsAt?.slice(0, 5) ?? "17:00");
  // Open-ended: start time only, finish whenever the work is done (drivers).
  const [openEnded, setOpenEnded] = useState(template ? template.endsAt === null : false);
  const [unpaidBreak, setUnpaidBreak] = useState(String(template?.unpaidBreakMinutes ?? 30));
  const [workingDays, setWorkingDays] = useState<number[]>(template?.workingDays ?? [1, 2, 3, 4, 5]);
  const [color, setColor] = useState(template?.color ?? SHIFT_COLORS[0]);
  const [isDefault, setIsDefault] = useState(template?.isDefault ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleDay(day: number) {
    setWorkingDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort((a, b) => a - b)));
  }

  const breakMinutes = Number(unpaidBreak);
  const overnight = endsAt <= startsAt;
  const paid = shiftHours({ shiftDate: "2026-01-05", startsAt, endsAt: openEnded ? null : endsAt, unpaidBreakMinutes: Number.isFinite(breakMinutes) ? breakMinutes : 0 });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!workingDays.length) return setError("Pick at least one working day.");
    if (!openEnded && startsAt === endsAt) return setError("Start and end can't be the same time.");
    if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 480) return setError("Unpaid break must be 0–480 minutes.");
    setError(null);
    setSaving(true);
    try {
      const input = { name, branchName: branchName || null, startsAt, endsAt: openEnded ? null : endsAt, workingDays, isDefault, color, unpaidBreakMinutes: breakMinutes };
      const saved = template ? await updateWorkSchedule(template.id, input) : await createWorkSchedule(input);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the template."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{template ? "Edit template" : "Add template"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} placeholder="e.g. Warehouse day" />
          </label>
          <label>
            Location <span className="field-optional">optional</span>
            <input value={branchName} onChange={(e) => setBranchName(e.target.value)} disabled={saving} placeholder="All locations" />
          </label>
          <label>
            Starts at
            <input type="time" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} disabled={saving} />
          </label>
          {!openEnded && (
            <label>
              Ends at
              <input type="time" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} disabled={saving} />
              {overnight && startsAt !== endsAt && <small className="field-hint">Night shift — ends the next day.</small>}
            </label>
          )}
          <label className="checkbox-row">
            <input type="checkbox" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} disabled={saving} />
            <span>
              Open-ended — no fixed finish time
              <small className="field-hint">For drivers and anyone who finishes when the job is done. Shows as &ldquo;From {startsAt}&rdquo;; lateness still counts from the start time, and real hours come from their clock-out.</small>
            </span>
          </label>
          <label>
            Unpaid break (minutes)
            <input type="number" min={0} max={480} step={5} value={unpaidBreak} onChange={(e) => setUnpaidBreak(e.target.value)} disabled={saving} />
            <small className="field-hint">{openEnded ? "No scheduled hours — paid time comes from clock-in/clock-out." : `${formatHours(paid)} paid per shift.`}</small>
          </label>
          <label>
            Colour
            <span className="swatch-row">
              {SHIFT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch${color === c ? " selected" : ""}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Colour ${c}`}
                  aria-pressed={color === c}
                  disabled={saving}
                />
              ))}
            </span>
          </label>
          <h3 className="form-section">Working days</h3>
          <div className="weekday-picker" style={{ gridColumn: "1 / -1" }}>
            {weekdayOptions.map(([day, label]) => (
              <button key={day} type="button" className={workingDays.includes(day) ? "active" : ""} onClick={() => toggleDay(day)} disabled={saving} aria-pressed={workingDays.includes(day)}>
                {label}
              </button>
            ))}
          </div>
          <label className="checkbox-row">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} disabled={saving || !canSetDefault} />
            <span>
              Company default
              <small className="field-hint">
                Used for anyone without their own or a team template when filling the roster.{!canSetDefault && " Only HR can change this."}
              </small>
            </span>
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save template"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Default template per team and per-employee overrides.
function ScheduleDefaults({ templates, setNotice }: NoticeProps & { templates: AdminWorkSchedule[] }) {
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [teamDefaults, setTeamDefaults] = useState<Map<string, string | null>>(new Map());
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [assignments, setAssignments] = useState<Map<string, string>>(new Map());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listTeams(), listTeamDefaults(), listEmployees(), listScheduleAssignments()])
      .then(([t, td, e, a]) => {
        setTeams(t);
        setTeamDefaults(td);
        setEmployees(e.filter((x) => x.active && x.role !== "kiosk"));
        setAssignments(new Map(a.map((x) => [x.employeeId, x.scheduleId])));
      })
      .catch(() => undefined);
  }, []);

  const companyDefault = templates.find((t) => t.isDefault) ?? null;
  const nameOf = (id: string | null | undefined) => templates.find((t) => t.id === id)?.name ?? null;

  async function changeTeam(teamId: string, scheduleId: string) {
    setBusy(teamId);
    try {
      await setTeamSchedule(teamId, scheduleId || null);
      setTeamDefaults((prev) => new Map(prev).set(teamId, scheduleId || null));
      setNotice("Team default saved.");
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't save the team default."));
    } finally {
      setBusy(null);
    }
  }

  async function changeEmployee(employeeId: string, scheduleId: string) {
    setBusy(employeeId);
    try {
      await setEmployeeSchedule(employeeId, scheduleId || null);
      setAssignments((prev) => {
        const next = new Map(prev);
        if (scheduleId) next.set(employeeId, scheduleId);
        else next.delete(employeeId);
        return next;
      });
      setNotice("Employee template saved.");
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't save the employee template."));
    } finally {
      setBusy(null);
    }
  }

  const visibleEmployees = employees.filter((e) => matchesSearch(search, e.fullName, e.teamName));

  return (
    <section className="panel">
      <div className="panel-title">
        <h2>Who works which template</h2>
      </div>
      <p className="muted small">
        Used by <b>Fill week</b> on the Roster: an employee&apos;s own template wins, then their team&apos;s, then the company default
        ({companyDefault?.name ?? "none set"}). Rotations override all of these.
      </p>
      <h3 className="form-section">Teams</h3>
      {teams.map((team) => (
        <div className="table-row defaults-row" key={team.id}>
          <span>{team.name}</span>
          <select value={teamDefaults.get(team.id) ?? ""} onChange={(e) => changeTeam(team.id, e.target.value)} disabled={busy === team.id}>
            <option value="">Company default</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      ))}
      <h3 className="form-section">Employees</h3>
      <div className="search-input defaults-search">
        <Icon name="search" size={15} />
        <input type="search" placeholder="Search employees" aria-label="Search employees" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {visibleEmployees.map((e) => {
        const teamTemplate = e.teamId ? nameOf(teamDefaults.get(e.teamId)) : null;
        return (
          <div className="table-row defaults-row" key={e.id}>
            <span>
              {e.fullName}
              <em className="asset-sub">{e.teamName ?? "No team"}</em>
            </span>
            <select value={assignments.get(e.id) ?? ""} onChange={(ev) => changeEmployee(e.id, ev.target.value)} disabled={busy === e.id}>
              <option value="">{teamTemplate ? `Team default (${teamTemplate})` : `Company default${companyDefault ? ` (${companyDefault.name})` : ""}`}</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        );
      })}
    </section>
  );
}

// -- Roster tab: employees x days for one week --

function RosterView({ setNotice, isHrAdmin, isManager, currentUserId }: NoticeProps & { isHrAdmin: boolean; isManager: boolean; currentUserId: string }) {
  const [week, setWeek] = useState(() => weekStart(toIsoDate(new Date())));
  const [employees, setEmployees] = useState<AdminEmployee[] | null>(null);
  const [templates, setTemplates] = useState<AdminWorkSchedule[]>([]);
  const [shifts, setShifts] = useState<RosterShift[]>([]);
  const [leave, setLeave] = useState<RosterLeave[]>([]);
  const [holidays, setHolidays] = useState<Array<{ date: string; name: string }>>([]);
  const [daysOff, setDaysOff] = useState<DayOff[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [teamFilter, setTeamFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ employee: AdminEmployee; date: string } | null>(null);

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const weekEnd = days[6];
  const today = toIsoDate(new Date());

  function loadWeek() {
    Promise.all([listRosterShifts(week, weekEnd), listRosterLeave(week, weekEnd), listHolidaysBetween(week, weekEnd), listDaysOff(week, weekEnd)])
      .then(([s, l, h, o]) => {
        setShifts(s);
        setLeave(l);
        setHolidays(h);
        setDaysOff(o);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load the roster.")));
  }

  useEffect(() => {
    Promise.all([listEmployees(), listWorkSchedules(), listTeams()])
      .then(([e, t, tm]) => {
        setEmployees(e.filter((x) => x.active && x.role !== "kiosk"));
        setTemplates(t);
        setTeams(tm);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load employees.")));
  }, []);

  useEffect(() => {
    loadWeek();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const visible = (employees ?? [])
    .filter((e) => matchesTeam(teamFilter, e.teamId, teams) && matchesSearch(search, e.fullName, e.teamName))
    .sort((a, b) => (a.teamName ?? "~").localeCompare(b.teamName ?? "~") || a.fullName.localeCompare(b.fullName));
  const visibleIds = visible.map((e) => e.id);
  const shiftAt = new Map(shifts.map((s) => [`${s.employeeId}|${s.shiftDate}`, s]));
  const dayOffAt = new Map(daysOff.map((d) => [`${d.employeeId}|${d.date}`, d]));
  const holidayOn = new Map(holidays.map((h) => [h.date, h.name]));
  const templateById = new Map(templates.map((t) => [t.id, t]));
  const drafts = shifts.filter((s) => s.status === "draft").length;

  // Approved leave wins over a pending request on the same day.
  function leaveOn(employeeId: string, date: string) {
    const matches = leave.filter((l) => l.employeeId === employeeId && l.startsOn <= date && l.endsOn >= date);
    return matches.find((l) => l.status === "approved") ?? matches[0] ?? null;
  }

  async function run(label: string, fn: () => Promise<string>) {
    setBusy(label);
    try {
      setNotice(await fn());
      loadWeek();
    } catch (err) {
      setNotice(errorMessage(err, "Something went wrong."));
    } finally {
      setBusy(null);
    }
  }

  function handleFill() {
    run("fill", async () => {
      const n = await fillRoster(week, weekEnd, visibleIds);
      return n
        ? `Added ${n} draft shift${n === 1 ? "" : "s"} from templates and rotations. Bank holidays, leave and days off were skipped.`
        : "No empty days to fill — everyone shown already has shifts, leave, or a day off.";
    });
  }

  function handleCopy() {
    run("copy", async () => {
      const n = await copyPreviousWeek(week, visibleIds);
      return n ? `Copied ${n} shift${n === 1 ? "" : "s"} from last week as drafts.` : "Nothing to copy — last week had no shifts for empty days.";
    });
  }

  function handlePublish() {
    if (!window.confirm(`Publish ${drafts} draft shift${drafts === 1 ? "" : "s"} for this week? Employees will see them in the app.`)) return;
    run("publish", async () => {
      const n = await publishRoster(week, weekEnd);
      return `Published ${n} shift${n === 1 ? "" : "s"}.`;
    });
  }

  function handleClear() {
    if (!window.confirm(`Delete all ${drafts} unpublished (draft) shifts this week? Published shifts are kept.`)) return;
    run("clear", async () => {
      const n = await clearDrafts(week, weekEnd);
      return `Removed ${n} draft shift${n === 1 ? "" : "s"}.`;
    });
  }

  function handleExport() {
    downloadCsv(
      `roster-${week}.csv`,
      ["Name", "Surname", "Team", ...days.map((d, i) => `${weekdayOptions[i][1]} ${formatCsvDate(d)}${holidayOn.has(d) ? ` (${holidayOn.get(d)})` : ""}`), "Paid hours"],
      visible.map((e) => {
        let total = 0;
        const cells = days.map((d) => {
          const s = shiftAt.get(`${e.id}|${d}`);
          if (s) {
            total += shiftHours(s);
            return `${formatShiftTime(s)}${s.status === "draft" ? " (draft)" : ""}`;
          }
          const l = leaveOn(e.id, d);
          if (l?.status === "approved") return `Leave (${leaveTypeLabel(l.leaveType)})`;
          if (dayOffAt.has(`${e.id}|${d}`)) return "Off";
          if (holidayOn.has(d)) return "Bank holiday";
          return "";
        });
        return [e.firstName, e.lastName, e.teamName ?? "", ...cells, Math.round(total * 100) / 100];
      }),
    );
  }

  const editingLeave = editing ? leaveOn(editing.employee.id, editing.date) : null;

  return (
    <>
      <div className="roster-toolbar">
        <div className="week-nav">
          <button className="icon-action" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week"><Icon name="arrowLeft" size={15} /></button>
          <b>{formatDate(week)} – {formatDate(weekEnd)} {weekEnd.slice(0, 4)}</b>
          <button className="icon-action" onClick={() => setWeek(addDays(week, 7))} aria-label="Next week"><Icon name="chevronRight" size={15} /></button>
          <button className="outline-button" onClick={() => setWeek(weekStart(today))}>This week</button>
        </div>
        <div className="search-input">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search employee" aria-label="Search employee" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="team-select" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
          <option value="">All teams</option>
          <TeamFilterOptions teams={teams} />
          <option value="none">{NO_TEAM}</option>
        </select>
      </div>
      <div className="roster-actions">
        <button className="outline-button" onClick={handleFill} disabled={busy !== null || visibleIds.length === 0}>
          <Icon name="plus" size={15} /> {busy === "fill" ? "Filling…" : "Fill week"}
        </button>
        <button className="outline-button" onClick={handleCopy} disabled={busy !== null || visibleIds.length === 0}>
          <Icon name="swap" size={15} /> {busy === "copy" ? "Copying…" : "Copy last week"}
        </button>
        <button className="outline-button" onClick={handleExport} disabled={visible.length === 0}>
          <Icon name="download" size={15} /> Export
        </button>
        <span className="toolbar-spacer" />
        {drafts > 0 && (
          <button className="outline-button danger-outline" onClick={handleClear} disabled={busy !== null}>
            Clear drafts
          </button>
        )}
        <button className="primary-admin" onClick={handlePublish} disabled={busy !== null || drafts === 0}>
          <Icon name="check" size={15} /> {busy === "publish" ? "Publishing…" : drafts > 0 ? `Publish ${drafts} draft${drafts === 1 ? "" : "s"}` : "All published"}
        </button>
      </div>
      {editing && (
        <RosterDayModal
          employee={editing.employee}
          date={editing.date}
          shift={shiftAt.get(`${editing.employee.id}|${editing.date}`) ?? null}
          dayOff={dayOffAt.get(`${editing.employee.id}|${editing.date}`) ?? null}
          leave={editingLeave}
          holiday={holidayOn.get(editing.date) ?? null}
          canCancelLeave={!!editingLeave && (isHrAdmin || isManager || editingLeave.recordedBy === currentUserId)}
          templates={templates}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setNotice(message);
            loadWeek();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !employees ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        <EmptyPanel icon="users" title="No one to roster" note="No active employees match these filters." />
      ) : (
        <section className="panel roster-panel">
          <div className="roster-grid" role="grid" aria-label="Weekly roster">
            <div className="roster-row roster-head" role="row">
              <span role="columnheader">Employee</span>
              {days.map((d, i) => (
                <span role="columnheader" key={d} className={`${d === today ? "today" : ""}${holidayOn.has(d) ? " holiday" : ""}`} title={holidayOn.get(d)}>
                  {weekdayOptions[i][1]} <small>{d.slice(8)}</small>
                  {holidayOn.has(d) && <em className="holiday-name">{holidayOn.get(d)}</em>}
                </span>
              ))}
              <span role="columnheader">Hours</span>
            </div>
            {visible.map((e) => {
              let total = 0;
              return (
                <div className="roster-row" role="row" key={e.id}>
                  <span className="roster-person" role="rowheader">
                    <b>{e.fullName}</b>
                    <em className="asset-sub">{e.teamName ?? "No team"}</em>
                  </span>
                  {days.map((d) => {
                    const s = shiftAt.get(`${e.id}|${d}`);
                    const l = leaveOn(e.id, d);
                    const off = dayOffAt.get(`${e.id}|${d}`);
                    const holiday = holidayOn.get(d);
                    if (s) total += shiftHours(s);
                    const t = s?.scheduleId ? templateById.get(s.scheduleId) : undefined;
                    const open = () => setEditing({ employee: e, date: d });
                    // A shift on a leave day or a bank holiday is allowed
                    // (someone may have to cover) but flagged.
                    const conflict = s ? (holiday ? `Bank holiday: ${holiday}` : l?.status === "approved" ? `On ${leaveTypeLabel(l.leaveType).toLowerCase()} leave` : null) : null;
                    return (
                      <span role="gridcell" key={d} className={`roster-cell${d === today ? " today" : ""}${holiday ? " holiday" : ""}`}>
                        {s ? (
                          <button
                            className={`shift-chip${s.status === "draft" ? " draft" : ""}${conflict ? " conflict" : ""}`}
                            style={{ "--shift-color": t?.color ?? "#6b7280" } as React.CSSProperties}
                            onClick={open}
                            title={`${t?.name ?? "Custom shift"}${s.status === "draft" ? " · draft" : ""}${s.note ? ` · ${s.note}` : ""}${conflict ? ` · ⚠ ${conflict}` : ""}`}
                          >
                            <b>{conflict && "⚠ "}{formatShiftTime(s)}</b>
                            <span>{t?.name ?? "Custom"}{s.status === "draft" ? " · draft" : ""}</span>
                          </button>
                        ) : holiday ? (
                          <button className="holiday-chip" onClick={open} title={`${holiday} — not counted as leave; click to roster someone anyway`}>Bank holiday</button>
                        ) : l?.status === "approved" ? (
                          <button className="leave-chip" onClick={open} title={l.note ?? undefined}>{leaveTypeLabel(l.leaveType)}</button>
                        ) : off ? (
                          <button className="off-chip" onClick={open} title={off.note ?? undefined}>Off</button>
                        ) : l ? (
                          <button className="leave-chip pending" onClick={open} title="Leave requested, not yet approved">{leaveTypeLabel(l.leaveType)}?</button>
                        ) : (
                          <button className="roster-add" onClick={open} aria-label={`Plan ${e.fullName} on ${d}`}>
                            <Icon name="plus" size={14} />
                          </button>
                        )}
                      </span>
                    );
                  })}
                  <span className="roster-total">{formatHours(total)}</span>
                </div>
              );
            })}
          </div>
          <p className="muted small roster-legend">
            Dashed = draft (not visible to employees until published). Coloured bar = template. &ldquo;Off&rdquo;, leave and bank holidays are skipped by
            Fill week; plain empty days may be filled. &ldquo;Annual?&rdquo; = requested, not approved yet. ⚠ = shift clashes with leave or a bank holiday.
          </p>
        </section>
      )}
    </>
  );
}

type RosterDayMode = "shift" | "off" | "leave";

// One person, one day: a shift, an explicit day off, or leave booked on their
// behalf (typically unpaid).
function RosterDayModal({
  employee,
  date,
  shift,
  dayOff,
  leave,
  holiday,
  canCancelLeave,
  templates,
  onClose,
  onSaved,
}: {
  employee: AdminEmployee;
  date: string;
  shift: RosterShift | null;
  dayOff: DayOff | null;
  leave: RosterLeave | null;
  holiday: string | null;
  canCancelLeave: boolean;
  templates: AdminWorkSchedule[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [mode, setMode] = useState<RosterDayMode>(dayOff ? "off" : "shift");
  const [scheduleId, setScheduleId] = useState(shift?.scheduleId ?? "");
  const [startsAt, setStartsAt] = useState(shift?.startsAt.slice(0, 5) ?? "09:00");
  const [endsAt, setEndsAt] = useState(shift?.endsAt?.slice(0, 5) ?? "17:00");
  const [openEnded, setOpenEnded] = useState(shift ? shift.endsAt === null : false);
  const [unpaidBreak, setUnpaidBreak] = useState(String(shift?.unpaidBreakMinutes ?? 30));
  const [note, setNote] = useState(shift?.note ?? dayOff?.note ?? "");
  const [leaveType, setLeaveType] = useState("unpaid");
  const [leaveEnds, setLeaveEnds] = useState(date);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const approvedLeave = leave?.status === "approved" ? leave : null;

  function pickTemplate(id: string) {
    setScheduleId(id);
    const t = templates.find((x) => x.id === id);
    if (t) {
      setStartsAt(t.startsAt.slice(0, 5));
      setOpenEnded(t.endsAt === null);
      if (t.endsAt) setEndsAt(t.endsAt.slice(0, 5));
      setUnpaidBreak(String(t.unpaidBreakMinutes));
    }
  }

  async function save(fn: () => Promise<string>) {
    setError(null);
    setSaving(true);
    try {
      onSaved(await fn());
    } catch (err) {
      setError(errorMessage(err, "Couldn't save."));
      setSaving(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "shift") {
      const breakMinutes = Number(unpaidBreak);
      if (!openEnded && startsAt === endsAt) return setError("Start and end can't be the same time.");
      if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 480) return setError("Unpaid break must be 0–480 minutes.");
      save(async () => {
        if (dayOff) await removeDayOff(dayOff.id);
        await saveRosterShift(shift?.id ?? null, {
          employeeId: employee.id,
          shiftDate: date,
          scheduleId: scheduleId || null,
          startsAt,
          endsAt: openEnded ? null : endsAt,
          unpaidBreakMinutes: breakMinutes,
          note,
        });
        return shift ? "Shift updated." : "Draft shift added — publish the week when ready.";
      });
    } else if (mode === "off") {
      save(async () => {
        await setDayOff(employee.id, date, note, shift?.id ?? null);
        return `${employee.fullName} is off on ${formatDate(date)}.`;
      });
    } else {
      if (!leaveEnds || leaveEnds < date) return setError("The last day must be on or after the first.");
      save(async () => {
        const status = await recordLeaveForEmployee(employee.id, leaveType, date, leaveEnds, note);
        if (leaveType === "medical") {
          return `Sick leave recorded for ${employee.fullName}. It stays pending until their medical certificate is uploaded and it's approved.`;
        }
        return status === "pending"
          ? `${leaveTypeLabel(leaveType)} leave recorded for ${employee.fullName}, but it takes their balance below zero, so it's waiting for HR to approve.`
          : `${leaveTypeLabel(leaveType)} leave recorded for ${employee.fullName}.`;
      });
    }
  }

  function handleRemoveShift() {
    if (!shift) return;
    if (!window.confirm(`Remove ${employee.fullName}'s shift on ${formatDate(date)}? The day will be empty and "Fill week" may fill it again — use "Day off" to keep it free.`)) return;
    save(async () => {
      await deleteRosterShift(shift.id);
      return "Shift removed.";
    });
  }

  function handleRemoveDayOff() {
    if (!dayOff) return;
    save(async () => {
      await removeDayOff(dayOff.id);
      return "Day off removed.";
    });
  }

  function handleCancelLeave() {
    if (!approvedLeave) return;
    const span =
      approvedLeave.startsOn === approvedLeave.endsOn ? formatDate(approvedLeave.startsOn) : `${formatDate(approvedLeave.startsOn)} – ${formatDate(approvedLeave.endsOn)}`;
    if (!window.confirm(`Cancel ${employee.fullName}'s ${leaveTypeLabel(approvedLeave.leaveType).toLowerCase()} leave (${span})? Any days used are given back.`)) return;
    save(async () => {
      await cancelLeaveRequest(approvedLeave.id, "Removed from the roster");
      return "Leave cancelled.";
    });
  }

  const cancelLeaveButton = approvedLeave && canCancelLeave && (
    <button type="button" className="outline-button danger-outline" onClick={handleCancelLeave} disabled={saving}>
      <Icon name="trash" size={14} /> Cancel leave
    </button>
  );

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div>
            <h2>Plan the day</h2>
            <p className="muted small">
              {employee.fullName} · {new Date(`${date}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: "long", day: "numeric", month: "short" })}
              {shift && ` · ${shift.status === "draft" ? "Draft" : "Published"} shift`}
            </p>
          </div>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        {holiday && <p className="roster-note holiday"><Icon name="calendar" size={14} /> Bank holiday: {holiday}</p>}
        {leave && (
          <p className={`roster-note${leave.status === "approved" ? " leave" : ""}`}>
            <Icon name="calendar" size={14} /> {leaveTypeLabel(leave.leaveType)} leave {leave.status === "approved" ? "booked" : "requested, pending approval"}:{" "}
            {leave.startsOn === leave.endsOn ? formatDate(leave.startsOn) : `${formatDate(leave.startsOn)} – ${formatDate(leave.endsOn)}`}
            {leave.note && <> · {leave.note}</>}
          </p>
        )}
        {approvedLeave && !shift && !holiday ? (
          <>
            {!canCancelLeave && <p className="muted small">Only HR, their manager, or whoever booked it can cancel this leave.</p>}
            {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
            <div className="admin-modal-actions">
              {cancelLeaveButton}
              <span className="toolbar-spacer" />
              <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Close</button>
            </div>
          </>
        ) : (
          <form className="admin-login-form" onSubmit={handleSubmit}>
            <div className="module-tabs roster-mode">
              <button type="button" className={mode === "shift" ? "active" : ""} onClick={() => setMode("shift")} disabled={saving}>Shift</button>
              <button type="button" className={mode === "off" ? "active" : ""} onClick={() => setMode("off")} disabled={saving}>Day off</button>
              {!approvedLeave && (
                <button type="button" className={mode === "leave" ? "active" : ""} onClick={() => setMode("leave")} disabled={saving}>Leave</button>
              )}
            </div>
            {mode === "shift" && (
              <>
                <label>
                  Template
                  <select value={scheduleId} onChange={(e) => pickTemplate(e.target.value)} disabled={saving}>
                    <option value="">Custom times</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name} ({formatShiftTime(t)})</option>
                    ))}
                  </select>
                </label>
                <label>
                  Starts at
                  <input type="time" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} disabled={saving} />
                </label>
                {!openEnded && (
                  <label>
                    Ends at
                    <input type="time" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} disabled={saving} />
                    {endsAt < startsAt && <small className="field-hint">Ends the next day.</small>}
                  </label>
                )}
                <label className="checkbox-row">
                  <input type="checkbox" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} disabled={saving} />
                  <span>Open-ended — finishes when the work is done</span>
                </label>
                <label>
                  Unpaid break (minutes)
                  <input type="number" min={0} max={480} step={5} value={unpaidBreak} onChange={(e) => setUnpaidBreak(e.target.value)} disabled={saving} />
                </label>
              </>
            )}
            {mode === "off" && (
              <p className="muted small roster-mode-hint">
                {dayOff
                  ? "Marked as a day off. Switch to Shift to roster them instead, or remove the marker."
                  : `Keeps ${formatDate(date)} free: Fill week and Copy last week won't put a shift here.${shift ? " Their shift that day will be removed." : ""}`}
              </p>
            )}
            {mode === "leave" && (
              <>
                <label>
                  Leave type
                  <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} disabled={saving}>
                    {leaveTypeOptions.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Last day
                  <DateInput required value={leaveEnds} min={date} onChange={setLeaveEnds} disabled={saving} />
                </label>
                <p className="muted small roster-mode-hint">
                  Booked as approved leave starting {formatDate(date)}. Bank holidays inside the period aren&apos;t counted. Annual and sick leave come
                  out of their balance; unpaid and other don&apos;t (unless HR set an &ldquo;other&rdquo; allowance). Sick leave stays pending until
                  a medical certificate is uploaded in Leave management. Shifts in this period are removed.
                </p>
              </>
            )}
            {!(mode === "off" && dayOff) && (
              <label>
                Note <span className="field-optional">{mode === "shift" ? "optional, shown to the employee" : "optional"}</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} placeholder={mode === "shift" ? "e.g. Loading bay 2" : "e.g. Family matter"} />
              </label>
            )}
            {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
            <div className="admin-modal-actions">
              {shift && mode === "shift" && (
                <button type="button" className="outline-button danger-outline" onClick={handleRemoveShift} disabled={saving}>
                  <Icon name="trash" size={14} /> Remove
                </button>
              )}
              {dayOff && mode === "off" && (
                <button type="button" className="outline-button danger-outline" onClick={handleRemoveDayOff} disabled={saving}>
                  <Icon name="trash" size={14} /> Remove day off
                </button>
              )}
              {cancelLeaveButton}
              <span className="toolbar-spacer" />
              <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
              {!(mode === "off" && dayOff) && (
                <button className="primary-admin" type="submit" disabled={saving}>
                  {saving ? "Saving…" : mode === "shift" ? "Save shift" : mode === "off" ? "Mark day off" : "Record leave"}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// -- Rotations tab --

function RotationsView({ setNotice, isHrAdmin }: NoticeProps & { isHrAdmin: boolean }) {
  const [rotations, setRotations] = useState<Rotation[] | null>(null);
  const [assignments, setAssignments] = useState<RotationAssignment[]>([]);
  const [templates, setTemplates] = useState<AdminWorkSchedule[]>([]);
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Rotation | "new" | null>(null);
  const [assigning, setAssigning] = useState<Rotation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    Promise.all([listRotations(), listRotationAssignments(), listWorkSchedules(), listEmployees()])
      .then(([r, a, t, e]) => {
        setRotations(r);
        setAssignments(a);
        setTemplates(t);
        setEmployees(e);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load rotations.")));
  }

  useEffect(() => {
    load();
  }, []);

  const templateById = new Map(templates.map((t) => [t.id, t]));
  const nameById = new Map(employees.map((e) => [e.id, e.fullName]));
  const today = toIsoDate(new Date());

  async function handleDelete(r: Rotation) {
    if (!window.confirm(`Delete the "${r.name}" rotation and all its assignments? Shifts already on the roster stay.`)) return;
    setBusyId(r.id);
    try {
      await deleteRotation(r.id);
      setNotice(`Rotation "${r.name}" deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the rotation."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnd(a: RotationAssignment) {
    const last = window.prompt("Last day on this rotation (YYYY-MM-DD):", addDays(today, -1));
    if (!last) return;
    const iso = parseDateInput(last);
    if (!iso || iso < a.startsOn) {
      setNotice("Enter a valid date on or after the rotation start.");
      return;
    }
    setBusyId(a.id);
    try {
      await endRotationAssignment(a.id, iso);
      setNotice("Rotation end date saved.");
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't end the rotation."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveAssignment(a: RotationAssignment) {
    if (!window.confirm(`Remove ${nameById.get(a.employeeId) ?? "this person"} from the rotation? Shifts already on the roster stay.`)) return;
    setBusyId(a.id);
    try {
      await deleteRotationAssignment(a.id);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't remove the assignment."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {isHrAdmin && <Toolbar action="New rotation" onAction={() => setEditing("new")} />}
      {editing && (
        <RotationModal
          rotation={editing === "new" ? null : editing}
          templates={templates}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setEditing(null);
            setNotice(`Rotation "${name}" saved.`);
            load();
          }}
        />
      )}
      {assigning && (
        <AssignRotationModal
          rotation={assigning}
          employees={employees.filter((e) => e.active && e.role !== "kiosk")}
          onClose={() => setAssigning(null)}
          onSaved={(count) => {
            setAssigning(null);
            setNotice(`${count} ${count === 1 ? "person" : "people"} added to "${assigning.name}". Use Fill week on the Roster to create their shifts.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rotations ? (
        <LoadingPanel />
      ) : rotations.length === 0 ? (
        <EmptyPanel
          icon="swap"
          title="No rotations yet"
          note={isHrAdmin ? "Create a repeating pattern like 4 days on / 4 off or 2 weeks days / 2 weeks nights." : "HR hasn't set up any rotations."}
        />
      ) : (
        rotations.map((r) => {
          const people = assignments.filter((a) => a.rotationId === r.id);
          return (
            <section className="panel" key={r.id}>
              <div className="panel-title">
                <div>
                  <h2>{r.name}</h2>
                  <p className="muted small">{r.cycleDays}-day cycle · {r.days.filter(Boolean).length} working days</p>
                </div>
                {isHrAdmin && (
                  <span className="row-actions">
                    <button className="outline-button" onClick={() => setAssigning(r)} disabled={busyId === r.id}><Icon name="userPlus" size={14} /> Assign</button>
                    <button className="outline-button" onClick={() => setEditing(r)} disabled={busyId === r.id}><Icon name="edit" size={14} /> Edit</button>
                    <button className="icon-action reject" onClick={() => handleDelete(r)} disabled={busyId === r.id} aria-label={`Delete ${r.name}`}><Icon name="trash" size={15} /></button>
                  </span>
                )}
              </div>
              <div className="rotation-pattern" aria-label="Cycle pattern">
                {r.days.map((id, i) => {
                  const t = id ? templateById.get(id) : undefined;
                  return (
                    <span key={i} className={t ? "on" : "off"} style={t ? ({ "--shift-color": t.color } as React.CSSProperties) : undefined} title={`Day ${i + 1}: ${t ? `${t.name} ${formatShiftTime(t)}` : "Off"}`}>
                      {i + 1}
                    </span>
                  );
                })}
              </div>
              {people.length > 0 && (
                <>
                  <h3 className="form-section">On this rotation</h3>
                  {people.map((a) => (
                    <div className="table-row defaults-row" key={a.id}>
                      <span>
                        {nameById.get(a.employeeId) ?? "Unknown"}
                        <em className="asset-sub">From {formatDate(a.startsOn)} {a.startsOn.slice(0, 4)}{a.endsOn ? ` to ${formatDate(a.endsOn)} ${a.endsOn.slice(0, 4)}` : " · ongoing"}</em>
                      </span>
                      {isHrAdmin && (
                        <span className="row-actions">
                          {!a.endsOn && <button className="outline-button" onClick={() => handleEnd(a)} disabled={busyId === a.id}>End</button>}
                          <button className="icon-action reject" onClick={() => handleRemoveAssignment(a)} disabled={busyId === a.id} aria-label="Remove from rotation"><Icon name="trash" size={15} /></button>
                        </span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </section>
          );
        })
      )}
    </>
  );
}

function RotationModal({
  rotation,
  templates,
  onClose,
  onSaved,
}: {
  rotation: Rotation | null;
  templates: AdminWorkSchedule[];
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [name, setName] = useState(rotation?.name ?? "");
  const [days, setDays] = useState<Array<string | null>>(rotation?.days ?? Array.from({ length: 7 }, () => null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setLength(n: number) {
    const length = Math.max(1, Math.min(56, n || 1));
    setDays((prev) => Array.from({ length }, (_, i) => prev[i] ?? null));
  }

  // Quick fill: N days of a template then M days off, repeated across the cycle.
  function applyPattern(on: number, off: number, templateId: string) {
    setDays((prev) => prev.map((_, i) => (i % (on + off) < on ? templateId : null)));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!days.some(Boolean)) return setError("Give at least one day a shift.");
    setError(null);
    setSaving(true);
    try {
      await saveRotation(rotation?.id ?? null, name, days);
      onSaved(name.trim());
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the rotation."));
    } finally {
      setSaving(false);
    }
  }

  const firstTemplate = templates[0]?.id ?? "";

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{rotation ? "Edit rotation" : "New rotation"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} placeholder="e.g. 4 on / 4 off nights" />
          </label>
          <label>
            Cycle length (days)
            <input type="number" min={1} max={56} value={days.length} onChange={(e) => setLength(Number(e.target.value))} disabled={saving} />
            <small className="field-hint">The pattern repeats after this many days, starting on each person&apos;s start date.</small>
          </label>
          {templates.length > 0 && (
            <div className="pattern-presets">
              <span className="muted small">Quick fill with {templates[0].name}:</span>
              {[
                [5, 2],
                [4, 4],
                [3, 3],
                [2, 2],
              ].map(([on, off]) => (
                <button key={`${on}-${off}`} type="button" className="outline-button" onClick={() => applyPattern(on, off, firstTemplate)} disabled={saving}>
                  {on} on / {off} off
                </button>
              ))}
            </div>
          )}
          <h3 className="form-section">Days</h3>
          <div className="rotation-days">
            {days.map((value, i) => (
              <label key={i}>
                Day {i + 1}
                <select
                  value={value ?? ""}
                  onChange={(e) => setDays((prev) => prev.map((d, j) => (j === i ? e.target.value || null : d)))}
                  disabled={saving}
                >
                  <option value="">Day off</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save rotation"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssignRotationModal({
  rotation,
  employees,
  onClose,
  onSaved,
}: {
  rotation: Rotation;
  employees: AdminEmployee[];
  onClose: () => void;
  onSaved: (count: number) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [startsOn, setStartsOn] = useState(() => weekStart(addDays(toIsoDate(new Date()), 7)));
  const [endsOn, setEndsOn] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected.length) return setError("Choose at least one person.");
    if (!startsOn) return setError("Choose a start date.");
    setError(null);
    setSaving(true);
    try {
      await assignRotation(rotation.id, selected, startsOn, endsOn || null);
      onSaved(selected.length);
    } catch (err) {
      setError(errorMessage(err, "Couldn't assign the rotation."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Assign “{rotation.name}”</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Starts on (day 1 of the cycle)
            <DateInput required value={startsOn} onChange={setStartsOn} disabled={saving} />
          </label>
          <label>
            Ends on <span className="field-optional">optional</span>
            <DateInput value={endsOn} min={startsOn || undefined} onChange={setEndsOn} disabled={saving} />
          </label>
          <h3 className="form-section">People ({selected.length} selected)</h3>
          <div className="search-input defaults-search" style={{ gridColumn: "1 / -1" }}>
            <Icon name="search" size={15} />
            <input type="search" placeholder="Search" aria-label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="choice-grid">
            {employees
              .filter((e) => matchesSearch(search, e.fullName, e.teamName))
              .map((e) => (
                <label key={e.id} className="choice-chip">
                  <input
                    type="checkbox"
                    checked={selected.includes(e.id)}
                    onChange={() => setSelected((prev) => (prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id]))}
                    disabled={saving}
                  />
                  <span>
                    {e.fullName}
                    <em>{e.teamName ?? "No team"}</em>
                  </span>
                </label>
              ))}
          </div>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Assign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -- Rotations calendar: who the rotations put on which template, 4 weeks ahead --

function RotationsCalendar() {
  const [from, setFrom] = useState(() => weekStart(toIsoDate(new Date())));
  const [data, setData] = useState<{ rotations: Rotation[]; assignments: RotationAssignment[]; templates: AdminWorkSchedule[]; employees: AdminEmployee[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listRotations(), listRotationAssignments(), listWorkSchedules(), listEmployees()])
      .then(([rotations, assignments, templates, employees]) => setData({ rotations, assignments, templates, employees }))
      .catch((err) => setError(errorMessage(err, "Couldn't load rotations.")));
  }, []);

  const days = Array.from({ length: 28 }, (_, i) => addDays(from, i));
  if (error) return <ErrorState message={error} />;
  if (!data) return <LoadingPanel />;

  const rotationById = new Map(data.rotations.map((r) => [r.id, r]));
  const templateById = new Map(data.templates.map((t) => [t.id, t]));
  const nameById = new Map(data.employees.map((e) => [e.id, e.fullName]));
  const active = data.assignments.filter((a) => a.startsOn <= days[27] && (!a.endsOn || a.endsOn >= from));
  const today = toIsoDate(new Date());

  return (
    <>
      <div className="roster-toolbar">
        <div className="week-nav">
          <button className="icon-action" onClick={() => setFrom(addDays(from, -28))} aria-label="Previous 4 weeks"><Icon name="arrowLeft" size={15} /></button>
          <b>{formatDate(from)} – {formatDate(days[27])} {days[27].slice(0, 4)}</b>
          <button className="icon-action" onClick={() => setFrom(addDays(from, 28))} aria-label="Next 4 weeks"><Icon name="chevronRight" size={15} /></button>
          <button className="outline-button" onClick={() => setFrom(weekStart(today))}>Today</button>
        </div>
      </div>
      {active.length === 0 ? (
        <EmptyPanel icon="calendar" title="Nobody on a rotation in this period" note="Assign people to a rotation under Shift rotations." />
      ) : (
        <section className="panel roster-panel">
          <div className="rotation-calendar" style={{ "--days": days.length } as React.CSSProperties}>
            <div className="rc-row rc-head">
              <span>Employee</span>
              {days.map((d) => (
                <span key={d} className={d === today ? "today" : ""} title={d}>
                  {weekdayOptions[(new Date(`${d}T00:00:00`).getDay() + 6) % 7][1][0]}
                  <small>{d.slice(8)}</small>
                </span>
              ))}
            </div>
            {active.map((a) => {
              const rotation = rotationById.get(a.rotationId);
              if (!rotation) return null;
              return (
                <div className="rc-row" key={a.id}>
                  <span className="roster-person">
                    <b>{nameById.get(a.employeeId) ?? "Unknown"}</b>
                    <em className="asset-sub">{rotation.name}</em>
                  </span>
                  {days.map((d) => {
                    const scheduleId = rotationScheduleOn(rotation, a, d);
                    const t = scheduleId ? templateById.get(scheduleId) : undefined;
                    return (
                      <span
                        key={d}
                        className={`rc-cell${scheduleId === undefined ? " outside" : t ? " on" : " off"}${d === today ? " today" : ""}`}
                        style={t ? ({ "--shift-color": t.color } as React.CSSProperties) : undefined}
                        title={`${d}: ${scheduleId === undefined ? "Not on rotation" : t ? `${t.name} ${formatShiftTime(t)}` : "Day off"}`}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
          <p className="muted small roster-legend">Coloured = working (template colour), grey = day off, blank = not on the rotation. This is the plan; the Roster shows the actual shifts.</p>
        </section>
      )}
    </>
  );
}

// -- Swap requests (approval) --

function swapShiftText(s: { shiftDate: string; startsAt: string; endsAt: string | null } | null) {
  return s ? `${new Date(`${s.shiftDate}T00:00:00`).toLocaleDateString(APP_LOCALE, { weekday: "short", day: "numeric", month: "short" })} ${formatShiftTime(s)}` : "—";
}

function SwapRequestsAdmin({ setNotice, onChanged }: NoticeProps & { onChanged: (pendingApproval: number) => void }) {
  const [rows, setRows] = useState<ShiftSwap[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    listShiftSwaps()
      .then((r) => {
        setRows(r);
        onChanged(r.filter((x) => x.status === "pending_approval").length);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load swap requests.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function decide(row: ShiftSwap, approve: boolean) {
    const note = window.prompt(`${approve ? "Approve" : "Reject"} this swap? Optional note for the employees:`, "");
    if (note === null) return;
    setBusyId(row.id);
    try {
      await decideShiftSwap(row.id, approve, note);
      setNotice(approve ? "Swap approved — the roster has been updated." : "Swap rejected.");
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't decide the swap."));
    } finally {
      setBusyId(null);
    }
  }

  const visible = rows?.filter((r) => filter === "all" || r.status === "pending_approval" || r.status === "pending_colleague") ?? null;

  return (
    <>
      <div className="type-filter">
        <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>Open</button>
        <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All</button>
      </div>
      {error ? (
        <ErrorState message={error} />
      ) : !visible ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        <EmptyPanel icon="swap" title="No swap requests" note="When employees ask to swap shifts in the app, they appear here once the colleague accepts." />
      ) : (
        <section className="panel">
          <div className="table-head cols-5">
            <b>Requested by</b><b>Gives up</b><b>Swaps with</b><b>Status</b><b className="actions-head">Decide</b>
          </div>
          {visible.map((r) => (
            <div className="table-row cols-5" key={r.id}>
              <span>
                <b>{r.requesterName}</b>
                {r.message && <em className="asset-sub">“{r.message}”</em>}
              </span>
              <span>{swapShiftText(r.requesterShift)}</span>
              <span>
                {r.targetName}
                <em className="asset-sub">{r.targetShift ? `Gives back ${swapShiftText(r.targetShift)}` : "Covers the shift (nothing back)"}</em>
              </span>
              <span>
                <span className={`pill ${r.status === "approved" ? "success" : r.status.startsWith("pending") ? "pending" : r.status === "rejected" ? "danger" : ""}`}>
                  {SWAP_STATUS_LABELS[r.status]}
                </span>
                {r.decidedByName && <em className="asset-sub">by {r.decidedByName}{r.decisionNote ? ` — ${r.decisionNote}` : ""}</em>}
              </span>
              <span className="row-actions">
                {r.status === "pending_approval" && (
                  <>
                    <button className="icon-action approve" disabled={busyId === r.id} onClick={() => decide(r, true)} aria-label="Approve swap" title="Approve">
                      <Icon name="check" size={15} />
                    </button>
                    <button className="icon-action reject" disabled={busyId === r.id} onClick={() => decide(r, false)} aria-label="Reject swap" title="Reject">
                      <Icon name="x" size={15} />
                    </button>
                  </>
                )}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

const weekdayOptions: Array<[number, string]> = [
  [1, "Mon"],
  [2, "Tue"],
  [3, "Wed"],
  [4, "Thu"],
  [5, "Fri"],
  [6, "Sat"],
  [7, "Sun"],
];

function formatWorkingDays(days: number[]) {
  if (!days.length) return "No days set";
  if (days.length === 7) return "Every day";
  const labels = new Map(weekdayOptions);
  return [...days].sort((a, b) => a - b).map((d) => labels.get(d) ?? d).join(", ");
}


const assetCategoryLabels: Record<AssetCategory, string> = {
  laptop: "Laptop",
  phone: "Phone",
  vehicle: "Vehicle",
  tool: "Tool",
  uniform: "Uniform",
  other: "Other",
};

const assetCategoryIcons: Record<AssetCategory, Parameters<typeof Icon>[0]["name"]> = {
  laptop: "layout",
  phone: "device",
  vehicle: "swap",
  tool: "settings",
  uniform: "briefcase",
  other: "archive",
};

const assetStatusPill: Record<AssetStatus, string> = {
  available: "success",
  assigned: "pending",
  retired: "",
};

function Assets({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminAsset[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [assigning, setAssigning] = useState<AdminAsset | null>(null);
  const [historyFor, setHistoryFor] = useState<AdminAsset | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | AssetStatus>("all");

  function load() {
    listAssets()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load assets.")));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleReturn(asset: AdminAsset) {
    setBusyId(asset.id);
    try {
      await returnAsset(asset.id);
      setNotice(`${asset.name} marked as returned.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't record the return."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRetire(asset: AdminAsset) {
    const retiring = asset.status !== "retired";
    if (retiring && !window.confirm(`Retire ${asset.name}? It won't be assignable until restored.`)) return;
    setBusyId(asset.id);
    try {
      await setAssetRetired(asset.id, retiring);
      setNotice(retiring ? `${asset.name} retired.` : `${asset.name} restored to available.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the asset."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(asset: AdminAsset) {
    if (!window.confirm(`Permanently delete ${asset.name} (${asset.assetTag}) and its assignment history?`)) return;
    setBusyId(asset.id);
    try {
      await deleteAsset(asset.id);
      setNotice(`${asset.name} deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the asset."));
    } finally {
      setBusyId(null);
    }
  }

  const visible = rows?.filter((r) => (filter === "all" || r.status === filter) && matchesSearch(search, r.name, r.assetTag, r.serialNumber, r.holderName, assetCategoryLabels[r.category])) ?? null;
  const counts = {
    total: rows?.length ?? 0,
    assigned: rows?.filter((r) => r.status === "assigned").length ?? 0,
    available: rows?.filter((r) => r.status === "available").length ?? 0,
  };

  return (
    <>
      <Toolbar action="Add asset" onAction={() => setShowCreate(true)} search={search} onSearch={setSearch} searchPlaceholder="Search name, tag, serial or holder" />
      {showCreate && (
        <CreateAssetModal
          onClose={() => setShowCreate(false)}
          onCreated={(name) => {
            setShowCreate(false);
            setNotice(`Asset "${name}" added.`);
            load();
          }}
        />
      )}
      {assigning && (
        <AssignAssetModal
          asset={assigning}
          onClose={() => setAssigning(null)}
          onAssigned={(employeeName) => {
            setNotice(`${assigning.name} assigned to ${employeeName}.`);
            setAssigning(null);
            load();
          }}
        />
      )}
      {historyFor && <AssetHistoryModal asset={historyFor} onClose={() => setHistoryFor(null)} />}

      <div className="admin-stats">
        <Stat label="Total assets" value={String(counts.total)} note="In the register" />
        <Stat label="Assigned" value={String(counts.assigned)} note="Currently with staff" />
        <Stat label="Available" value={String(counts.available)} note="Ready to assign" />
      </div>

      <div className="module-tabs">
        {(["all", "assigned", "available", "retired"] as const).map((key) => (
          <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}>
            {key === "all" ? "All" : key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !visible ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        <EmptyPanel
          icon="briefcase"
          title={filter === "all" ? "No assets yet" : `No ${filter} assets`}
          note="Add laptops, phones, vehicles, tools, or uniforms to track who holds them."
        />
      ) : (
        <section className="panel">
          <div className="table-head cols-5"><b>Asset</b><b>Tag</b><b>Assigned to</b><b>Status</b><b className="actions-head">Actions</b></div>
          {visible.map((asset) => (
            <div className="table-row cols-5" key={asset.id}>
              <span className="asset-name">
                <i className="person-dot"><Icon name={assetCategoryIcons[asset.category]} size={14} /></i>
                <span>
                  {asset.name}
                  <em className="asset-sub">{assetCategoryLabels[asset.category]}{asset.serialNumber ? ` · ${asset.serialNumber}` : ""}</em>
                </span>
              </span>
              <span>{asset.assetTag}</span>
              <span>{asset.holderName ?? "—"}</span>
              <span className={`pill ${assetStatusPill[asset.status]}`}>{asset.status}</span>
              <span className="row-actions">
                {asset.status === "assigned" ? (
                  <button className="icon-action approve" disabled={busyId === asset.id} onClick={() => handleReturn(asset)} aria-label={`Mark ${asset.name} returned`} title="Mark returned">
                    <Icon name="check" size={15} />
                  </button>
                ) : (
                  <button className="icon-action" disabled={busyId === asset.id || asset.status === "retired"} onClick={() => setAssigning(asset)} aria-label={`Assign ${asset.name}`} title="Assign">
                    <Icon name="userPlus" size={15} />
                  </button>
                )}
                <button className="icon-action" onClick={() => setHistoryFor(asset)} aria-label={`History for ${asset.name}`} title="History">
                  <Icon name="archive" size={15} />
                </button>
                <button className="icon-action" disabled={busyId === asset.id || asset.status === "assigned"} onClick={() => handleRetire(asset)} aria-label={`Retire ${asset.name}`} title={asset.status === "retired" ? "Restore" : "Retire"}>
                  <Icon name={asset.status === "retired" ? "swap" : "archive"} size={15} />
                </button>
                <button className="icon-action reject" disabled={busyId === asset.id || asset.status === "assigned"} onClick={() => handleDelete(asset)} aria-label={`Delete ${asset.name}`} title="Delete">
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function CreateAssetModal({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string) => void }) {
  const [assetTag, setAssetTag] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<AssetCategory>("laptop");
  const [serialNumber, setSerialNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createAsset({ assetTag, name, category, serialNumber, notes });
      onCreated(name);
    } catch (err) {
      setError(errorMessage(err, "Couldn't add the asset."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Add asset</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Asset tag
            <input required value={assetTag} onChange={(e) => setAssetTag(e.target.value)} disabled={saving} placeholder="e.g. BAL-LT-014" />
          </label>
          <label>
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} placeholder="e.g. Dell Latitude 5540" />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value as AssetCategory)} disabled={saving}>
              {(Object.keys(assetCategoryLabels) as AssetCategory[]).map((key) => (
                <option key={key} value={key}>{assetCategoryLabels[key]}</option>
              ))}
            </select>
          </label>
          <label>
            Serial number (optional)
            <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} disabled={saving} />
          </label>
          <label>
            Notes (optional)
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={saving} rows={2} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Adding…" : "Add asset"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssignAssetModal({ asset, onClose, onAssigned }: { asset: AdminAsset; onClose: () => void; onAssigned: (employeeName: string) => void }) {
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listEmployees()
      .then((data) => setEmployees(data.filter((e) => e.active)))
      .catch(() => setEmployees([]));
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setError("Choose an employee.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await assignAsset(asset.id, employeeId, notes);
      onAssigned(employees.find((e) => e.id === employeeId)?.fullName ?? "employee");
    } catch (err) {
      setError(errorMessage(err, "Couldn't assign the asset."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Assign asset</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">{asset.name} · {asset.assetTag}</p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Employee
            <select required value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={saving}>
              <option value="">Select an employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>
              ))}
            </select>
          </label>
          <label>
            Notes (optional)
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={saving} rows={2} placeholder="Condition, accessories included…" />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Assigning…" : "Assign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssetHistoryModal({ asset, onClose }: { asset: AdminAsset; onClose: () => void }) {
  const [rows, setRows] = useState<AssetAssignmentRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAssetHistory(asset.id)
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load the history.")));
  }, [asset.id]);

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Assignment history</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">{asset.name} · {asset.assetTag}</p>
        {error ? (
          <ErrorState message={error} />
        ) : !rows ? (
          <LoadingPanel />
        ) : rows.length === 0 ? (
          <p className="muted small">This asset has never been assigned.</p>
        ) : (
          <div>
            <div className="table-head"><b>Employee</b><b>From</b><b>To</b></div>
            {rows.map((row) => (
              <div className="table-row" key={row.id}>
                <span>{row.employeeName}</span>
                <span>{formatDate(row.assignedOn)}</span>
                <span>{row.returnedOn ? formatDate(row.returnedOn) : <span className="pill pending">Still held</span>}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const payrollStatusPill: Record<PayrollPeriodStatus, string> = {
  draft: "pending",
  finalized: "",
  paid: "success",
};

function Payroll({ setNotice, isHrAdmin }: NoticeProps & { isHrAdmin: boolean }) {
  const [view, setView] = useState<"periods" | "rates">("periods");

  if (!isHrAdmin) {
    return <EmptyPanel icon="creditCard" title="Payroll" note="Payroll is managed by HR administrators." />;
  }

  return (
    <>
      <div className="module-tabs">
        <button className={view === "periods" ? "active" : ""} onClick={() => setView("periods")}>Periods</button>
        <button className={view === "rates" ? "active" : ""} onClick={() => setView("rates")}>Pay rates</button>
      </div>
      {view === "periods" ? <PayrollPeriods setNotice={setNotice} /> : <PayRates setNotice={setNotice} />}
    </>
  );
}

function PayrollPeriods({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminPayrollPeriod[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<AdminPayrollPeriod | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    listPayrollPeriods()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load payroll periods.")));
  }

  async function handleDelete(period: AdminPayrollPeriod) {
    const payslipNote =
      period.payslipCount > 0 ? ` Its ${period.payslipCount} draft payslip${period.payslipCount === 1 ? "" : "s"} will be deleted too.` : "";
    if (!window.confirm(`Delete the draft period "${period.label}"?${payslipNote} This can't be undone.`)) return;
    setBusyId(period.id);
    try {
      await deletePayrollPeriod(period.id);
      setNotice(`${period.label} was deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the period."));
    } finally {
      setBusyId(null);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (selected) {
    return (
      <PayrollPeriodDetail
        period={selected}
        onBack={() => {
          setSelected(null);
          load();
        }}
        onChanged={setSelected}
        setNotice={setNotice}
      />
    );
  }

  return (
    <>
      <Toolbar action="New period" onAction={() => setShowCreate(true)} />
      {showCreate && (
        <CreatePayrollPeriodModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            setNotice("Payroll period created.");
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="creditCard" title="No payroll periods yet" note="Create a period to start generating payslips." />
      ) : (
        <section className="panel">
          <div className="table-head cols-5"><b>Period</b><b>Dates</b><b>Status</b><b>Payslips</b><b className="actions-head">Actions</b></div>
          {rows.map((period) => (
            <div className="table-row cols-5" key={period.id}>
              <span>{period.label}</span>
              <span>{formatDate(period.startsOn)} – {formatDate(period.endsOn)}</span>
              <span className={`pill ${payrollStatusPill[period.status]}`}>{period.status}</span>
              <span>{period.payslipCount}</span>
              <span className="row-actions">
                {/* Finalized and paid periods are the payroll record and can't be
                    deleted (enforced in delete_payroll_period / RLS too). */}
                {period.status === "draft" && (
                  <button
                    className="icon-action reject"
                    disabled={busyId === period.id}
                    onClick={() => handleDelete(period)}
                    aria-label={`Delete ${period.label}`}
                    title="Delete draft period"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                )}
                <button className="icon-action" onClick={() => setSelected(period)} aria-label={`Open ${period.label}`} title="Open">
                  <Icon name="chevronRight" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function CreatePayrollPeriodModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [label, setLabel] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createPayrollPeriod({ label, startsOn, endsOn });
      onCreated();
    } catch (err) {
      setError(errorMessage(err, "Couldn't create the payroll period."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>New payroll period</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Label
            <input required value={label} onChange={(e) => setLabel(e.target.value)} disabled={saving} placeholder="e.g. August 2026" />
          </label>
          <label>
            Starts on
            <DateInput required value={startsOn} max={endsOn || undefined} onChange={setStartsOn} disabled={saving} />
          </label>
          <label>
            Ends on
            <DateInput required value={endsOn} min={startsOn || undefined} onChange={setEndsOn} disabled={saving} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Creating…" : "Create period"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PayrollPeriodDetail({
  period,
  onBack,
  onChanged,
  setNotice,
}: {
  period: AdminPayrollPeriod;
  onBack: () => void;
  onChanged: (period: AdminPayrollPeriod) => void;
  setNotice: (value: string) => void;
}) {
  const [rows, setRows] = useState<AdminPayslip[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<AdminPayslip | null>(null);

  function load() {
    listPayslips(period.id)
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load payslips.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period.id]);

  async function refreshPeriod() {
    const periods = await listPayrollPeriods();
    const updated = periods.find((p) => p.id === period.id);
    if (updated) onChanged(updated);
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      await generatePayslips(period.id);
      setNotice("Payslips generated.");
      await load();
      await refreshPeriod();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't generate payslips."));
    } finally {
      setGenerating(false);
    }
  }

  async function handleFinalize() {
    if (!window.confirm(`Finalize ${period.label}? Payslip line items can't be edited afterwards.`)) return;
    setTransitioning(true);
    try {
      await finalizePayrollPeriod(period.id);
      setNotice(`${period.label} finalized.`);
      await load();
      await refreshPeriod();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't finalize the period."));
    } finally {
      setTransitioning(false);
    }
  }

  async function handleMarkPaid() {
    if (!window.confirm(`Mark ${period.label} as paid?`)) return;
    setTransitioning(true);
    try {
      await markPayrollPeriodPaid(period.id);
      setNotice(`${period.label} marked paid.`);
      await load();
      await refreshPeriod();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the period."));
    } finally {
      setTransitioning(false);
    }
  }

  async function handleExport() {
    if (!rows || rows.length === 0) {
      setNotice("No payslips to export for this period.");
      return;
    }
    setExporting(true);
    try {
      const nameOf = await loadExportNames();
      downloadCsv(
        `payroll-${period.label.replace(/\s+/g, "-").toLowerCase()}.csv`,
        ["Name", "Surname", "Employee code", "Pay type", "Hours", "Gross pay", "Deductions", "Net pay", "Status"],
        rows.map((row) => [
          ...nameOf(row.employeeId, row.employeeName),
          row.employeeCode,
          row.payType,
          row.hoursWorked ?? "",
          row.grossPay,
          row.totalDeductions,
          row.netPay,
          row.status,
        ]),
      );
    } finally {
      setExporting(false);
    }
  }

  const totals = (rows ?? []).reduce(
    (acc, row) => ({ gross: acc.gross + row.grossPay, net: acc.net + row.netPay }),
    { gross: 0, net: 0 },
  );

  return (
    <>
      <button className="outline-button back-button" onClick={onBack}>
        <Icon name="arrowLeft" size={15} /> All periods
      </button>
      {selectedPayslip && (
        <PayslipDetailModal
          payslip={selectedPayslip}
          editable={period.status === "draft"}
          onClose={() => setSelectedPayslip(null)}
          onChanged={load}
          setNotice={setNotice}
        />
      )}
      <div className="panel-title">
        <h2>{period.label}</h2>
        <span className={`pill ${payrollStatusPill[period.status]}`}>{period.status}</span>
      </div>
      <p className="muted small">{formatDate(period.startsOn)} – {formatDate(period.endsOn)}</p>

      <div className="admin-stats">
        <Stat label="Payslips" value={String(rows?.length ?? 0)} note="Generated" />
        <Stat label="Total gross" value={totals.gross.toFixed(2)} note="This period" />
        <Stat label="Total net" value={totals.net.toFixed(2)} note="This period" />
      </div>

      <div className="toolbar">
        {period.status === "draft" && (
          <button className="outline-button" onClick={handleGenerate} disabled={generating}>
            <Icon name="plus" size={15} /> {generating ? "Generating…" : "Generate payslips"}
          </button>
        )}
        <button className="outline-button" onClick={handleExport} disabled={exporting || !rows?.length}>
          <Icon name="download" size={15} /> {exporting ? "Exporting…" : "Export CSV"}
        </button>
        {period.status === "draft" && (
          <button className="primary-admin" onClick={handleFinalize} disabled={transitioning || !rows?.length}>
            <Icon name="lock" size={15} /> Finalize period
          </button>
        )}
        {period.status === "finalized" && (
          <button className="primary-admin" onClick={handleMarkPaid} disabled={transitioning}>
            <Icon name="check" size={15} /> Mark paid
          </button>
        )}
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="creditCard" title="No payslips yet" note="Generate payslips to draft pay for every active employee." />
      ) : (
        <section className="panel">
          <div className="table-head cols-8">
            <b>Employee</b><b>Pay type</b><b>Hours</b><b>Gross</b><b>Deductions</b><b>Net</b><b>Status</b><b>Actions</b>
          </div>
          {rows.map((row) => (
            <div className="table-row cols-8" key={row.id}>
              <span>{row.employeeName}</span>
              <span>{row.payType === "hourly" ? "Hourly" : "Salary"}</span>
              <span>{row.hoursWorked != null ? row.hoursWorked.toFixed(1) : "—"}</span>
              <span>{row.grossPay.toFixed(2)}</span>
              <span>{row.totalDeductions.toFixed(2)}</span>
              <span>{row.netPay.toFixed(2)}</span>
              <span className={`pill ${payrollStatusPill[row.status]}`}>{row.status}</span>
              <span className="row-actions">
                <button className="icon-action" onClick={() => setSelectedPayslip(row)} aria-label={`View payslip for ${row.employeeName}`} title="View payslip">
                  <Icon name="chevronRight" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function PayslipDetailModal({
  payslip,
  editable,
  onClose,
  onChanged,
  setNotice,
}: {
  payslip: AdminPayslip;
  editable: boolean;
  onClose: () => void;
  onChanged: () => void;
  setNotice: (value: string) => void;
}) {
  const [items, setItems] = useState<AdminPayslipLineItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    listPayslipLineItems(payslip.id)
      .then(setItems)
      .catch((err) => setError(errorMessage(err, "Couldn't load line items.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payslip.id]);

  async function handleDelete(item: AdminPayslipLineItem) {
    setBusyId(item.id);
    try {
      await deletePayslipLineItem(item.id);
      load();
      onChanged();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't remove the line item."));
    } finally {
      setBusyId(null);
    }
  }

  const totals = (items ?? []).reduce(
    (acc, item) => {
      if (item.lineType === "earning") acc.gross += item.amount;
      else acc.deductions += item.amount;
      return acc;
    },
    { gross: 0, deductions: 0 },
  );

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{payslip.employeeName}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">
          {payslip.employeeCode} · {payslip.payType === "hourly" ? `${payslip.hoursWorked?.toFixed(1) ?? 0}h worked` : "Salaried"}
        </p>

        {showAdd && (
          <AddPayslipLineItemForm
            payslipId={payslip.id}
            onCancel={() => setShowAdd(false)}
            onAdded={() => {
              setShowAdd(false);
              load();
              onChanged();
            }}
          />
        )}

        {error ? (
          <ErrorState message={error} />
        ) : !items ? (
          <LoadingPanel />
        ) : (
          <div>
            <div className="table-head"><b>Type</b><b>Label</b><b>Amount</b>{editable && <b></b>}</div>
            {items.map((item) => (
              <div className="table-row" key={item.id}>
                <span className={`pill ${item.lineType === "deduction" ? "danger" : "success"}`}>{item.lineType}</span>
                <span>{item.label}</span>
                <span>{item.amount.toFixed(2)}</span>
                {editable && (
                  <span className="row-actions">
                    <button className="icon-action reject" disabled={busyId === item.id} onClick={() => handleDelete(item)} aria-label={`Remove ${item.label}`} title="Remove">
                      <Icon name="trash" size={15} />
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="payslip-totals">
          <span>Gross <b>{totals.gross.toFixed(2)}</b></span>
          <span>Deductions <b>{totals.deductions.toFixed(2)}</b></span>
          <span>Net <b>{(totals.gross - totals.deductions).toFixed(2)}</b></span>
        </div>

        <div className="admin-modal-actions">
          {editable && !showAdd && (
            <button type="button" className="outline-button" onClick={() => setShowAdd(true)}>
              <Icon name="plus" size={15} /> Add line
            </button>
          )}
          <button className="primary-admin" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function AddPayslipLineItemForm({
  payslipId,
  onCancel,
  onAdded,
}: {
  payslipId: string;
  onCancel: () => void;
  onAdded: () => void;
}) {
  const [lineType, setLineType] = useState<PayslipLineType>("deduction");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = Number(amount);
    if (!label.trim() || !Number.isFinite(parsed) || parsed < 0) {
      setError("Enter a label and an amount of 0 or more.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await addPayslipLineItem({ payslipId, lineType, label, amount: parsed });
      onAdded();
    } catch (err) {
      setError(errorMessage(err, "Couldn't add the line item."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-login-form payslip-line-form" onSubmit={handleSubmit}>
      <label>
        Type
        <select value={lineType} onChange={(e) => setLineType(e.target.value as PayslipLineType)} disabled={saving}>
          <option value="earning">Earning</option>
          <option value="deduction">Deduction</option>
        </select>
      </label>
      <label>
        Label
        <input required value={label} onChange={(e) => setLabel(e.target.value)} disabled={saving} placeholder="e.g. Income tax" />
      </label>
      <label>
        Amount
        <input required type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={saving} />
      </label>
      {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
      <div className="admin-modal-actions">
        <button type="button" className="outline-button" onClick={onCancel} disabled={saving}>Cancel</button>
        <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Adding…" : "Add line"}</button>
      </div>
    </form>
  );
}

function PayRates({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminCompensation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminCompensation | null>(null);

  function load() {
    listEmployeeCompensation()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load pay rates.")));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      {editing && (
        <EditCompensationModal
          compensation={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setNotice(`Pay rate updated for ${editing.employeeName}.`);
            setEditing(null);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel icon="creditCard" title="No active employees" note="Pay rates appear here once employees are added." />
      ) : (
        <section className="panel">
          <div className="table-head cols-6">
            <b>Employee</b><b>Employee code</b><b>Pay type</b><b>Rate</b><b>Currency</b><b>Actions</b>
          </div>
          {rows.map((row) => (
            <div className="table-row cols-6" key={row.employeeId}>
              <span>{row.employeeName}</span>
              <span>{row.employeeCode}</span>
              <span>{row.payType === "hourly" ? "Hourly" : "Salary"}</span>
              <span>{row.payType === "hourly" ? row.hourlyRate?.toFixed(2) ?? "—" : row.monthlySalary?.toFixed(2) ?? "—"}</span>
              <span>{row.currency}</span>
              <span className="row-actions">
                <button className="icon-action" onClick={() => setEditing(row)} aria-label={`Edit pay rate for ${row.employeeName}`} title="Edit">
                  <Icon name="edit" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function EditCompensationModal({
  compensation,
  onClose,
  onSaved,
}: {
  compensation: AdminCompensation;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [payType, setPayType] = useState<PayType>(compensation.payType);
  const [monthlySalary, setMonthlySalary] = useState(compensation.monthlySalary != null ? String(compensation.monthlySalary) : "");
  const [hourlyRate, setHourlyRate] = useState(compensation.hourlyRate != null ? String(compensation.hourlyRate) : "");
  const [currency, setCurrency] = useState(compensation.currency);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const salary = Number(monthlySalary);
    const rate = Number(hourlyRate);
    if (payType === "salary" && (!monthlySalary || !Number.isFinite(salary) || salary < 0)) {
      setError("Enter a monthly salary of 0 or more.");
      return;
    }
    if (payType === "hourly" && (!hourlyRate || !Number.isFinite(rate) || rate < 0)) {
      setError("Enter an hourly rate of 0 or more.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await upsertEmployeeCompensation({
        employeeId: compensation.employeeId,
        payType,
        monthlySalary: payType === "salary" ? salary : null,
        hourlyRate: payType === "hourly" ? rate : null,
        currency,
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Couldn't update the pay rate."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{compensation.employeeName}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Pay type
            <select value={payType} onChange={(e) => setPayType(e.target.value as PayType)} disabled={saving}>
              <option value="salary">Monthly salary</option>
              <option value="hourly">Hourly rate</option>
            </select>
          </label>
          {payType === "salary" ? (
            <label>
              Monthly salary
              <input required type="number" min="0" step="0.01" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} disabled={saving} />
            </label>
          ) : (
            <label>
              Hourly rate
              <input required type="number" min="0" step="0.01" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} disabled={saving} />
            </label>
          )}
          <label>
            Currency
            <input required value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} disabled={saving} maxLength={3} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AttendanceLocations({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminAttendanceLocation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<AdminAttendanceLocation | null>(null);

  function load() {
    listAttendanceLocations()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load attendance locations.")));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <Toolbar action="Add location" onAction={() => setShowCreate(true)} />
      {showCreate && (
        <AttendanceLocationModal
          onClose={() => setShowCreate(false)}
          onSaved={(name) => {
            setShowCreate(false);
            setNotice(`Location "${name}" added.`);
            load();
          }}
        />
      )}
      {editing && (
        <AttendanceLocationModal
          location={editing}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setEditing(null);
            setNotice(`Location "${name}" updated.`);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !rows ? (
        <LoadingPanel />
      ) : rows.length === 0 ? (
        <EmptyPanel
          icon="building"
          title="No attendance locations yet"
          note="Add a location so employees can clock in as “office” from the PWA — direct clock-in checks that they're within its radius."
        />
      ) : (
        <section className="panel">
          <div className="table-head"><b>Location</b><b>Coordinates</b><b>Radius</b><b className="actions-head">Actions</b></div>
          {rows.map((location) => (
            <div className="table-row" key={location.id}>
              <span>{location.name}</span>
              <span>{location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}</span>
              <span>{location.radiusMeters}m</span>
              <span className="row-actions">
                <button className="icon-action" onClick={() => setEditing(location)} aria-label={`Edit ${location.name}`} title="Edit">
                  <Icon name="edit" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function AttendanceLocationModal({
  location,
  onClose,
  onSaved,
}: {
  location?: AdminAttendanceLocation;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [name, setName] = useState(location?.name ?? "");
  const [latitude, setLatitude] = useState(location ? String(location.latitude) : "");
  const [longitude, setLongitude] = useState(location ? String(location.longitude) : "");
  const [radiusMeters, setRadiusMeters] = useState(location ? String(location.radiusMeters) : "150");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const lat = Number(latitude);
    const lng = Number(longitude);
    const radius = Number(radiusMeters);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError("Enter a valid latitude between -90 and 90.");
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError("Enter a valid longitude between -180 and 180.");
      return;
    }
    if (!Number.isFinite(radius) || radius <= 0) {
      setError("Enter a radius greater than 0.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (location) {
        await updateAttendanceLocation({ id: location.id, name, latitude: lat, longitude: lng, radiusMeters: radius });
      } else {
        await createAttendanceLocation({ name, latitude: lat, longitude: lng, radiusMeters: radius });
      }
      onSaved(name);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the location."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{location ? "Edit location" : "Add location"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} disabled={saving} placeholder="e.g. Pristina HQ" />
          </label>
          <label>
            Latitude
            <input required type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} disabled={saving} placeholder="42.662914" />
          </label>
          <label>
            Longitude
            <input required type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} disabled={saving} placeholder="21.165503" />
          </label>
          <label>
            Radius (meters)
            <input required type="number" min="1" step="1" value={radiusMeters} onChange={(e) => setRadiusMeters(e.target.value)} disabled={saving} />
          </label>
          <p className="muted small">An employee clocking in as "office" from this location must be within this radius. Wider radius = more tolerant of GPS drift.</p>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : location ? "Save changes" : "Add location"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Devices({ setNotice }: NoticeProps) {
  const [rows, setRows] = useState<AdminDevice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [pinReveal, setPinReveal] = useState<{ label: string; pin: string } | null>(null);
  const [geofence, setGeofence] = useState<boolean | null>(null);
  const [savingGeofence, setSavingGeofence] = useState(false);

  function load() {
    listAttendanceDevices()
      .then(setRows)
      .catch((err) => setError(errorMessage(err, "Couldn't load kiosk devices.")));
  }

  useEffect(() => {
    load();
    getGeofenceEnforced()
      .then(setGeofence)
      .catch(() => setGeofence(false));
  }, []);

  async function handleGeofence(next: boolean) {
    if (
      next &&
      !window.confirm(
        "Turn on the geolocation rule? Phone clock-ins in office mode will be blocked unless the phone is inside the employee's approved location. " +
          "Anyone with phone clock-in but no approved location set will have to use the kiosk.",
      )
    )
      return;
    setSavingGeofence(true);
    try {
      await setGeofenceEnforced(next);
      setGeofence(next);
      setNotice(next ? "Geolocation rule on: office clock-ins from phones must be on site." : "Geolocation rule off: phone clock-ins are only flagged, not blocked.");
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't change the geolocation rule."));
    } finally {
      setSavingGeofence(false);
    }
  }

  async function handleRegenerate(device: AdminDevice) {
    setBusyId(device.id);
    try {
      const pin = await regenerateDevicePin(device.id);
      setPinReveal({ label: device.label, pin });
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't regenerate the PIN."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(device: AdminDevice) {
    setBusyId(device.id);
    try {
      await setDeviceActive(device.id, !device.active);
      setNotice(`${device.label} ${device.active ? "deactivated" : "reactivated"}.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the device."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(device: AdminDevice) {
    if (!window.confirm(`Delete "${device.label}"? If this tablet is still in use it will stop recording attendance and can't be re-paired with its current PIN.`)) return;
    setBusyId(device.id);
    try {
      await deleteAttendanceDevice(device.id);
      setNotice(`${device.label} deleted.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't delete the device."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Toolbar action="Register kiosk" onAction={() => setShowRegisterModal(true)} />
      {showRegisterModal && (
        <RegisterKioskModal
          onClose={() => setShowRegisterModal(false)}
          onRegistered={(device) => {
            setShowRegisterModal(false);
            setPinReveal({ label: device.label, pin: device.pin });
            load();
          }}
        />
      )}
      {pinReveal && <KioskPinModal label={pinReveal.label} pin={pinReveal.pin} onClose={() => setPinReveal(null)} />}
      <section className="panel">
        <div className="panel-title"><h2>QR attendance devices</h2><span className="pill success">QR mode enabled</span></div>
        <p className="muted">Employees show their rotating personal QR code. A dedicated tablet scans it and records the server-validated attendance event.</p>
        {error ? (
          <ErrorState message={error} />
        ) : !rows ? (
          <LoadingPanel />
        ) : rows.length === 0 ? (
          <p className="muted small">No kiosk devices registered yet.</p>
        ) : (
          rows.map((device) => (
            <div className="device-card" key={device.id}>
              <div>
                <b>{device.label}</b>
                <p className="muted">
                  {device.active ? "Active" : "Inactive"} · Restricted kiosk account
                  {device.lastSeenAt && <> · Last active {new Date(device.lastSeenAt).toLocaleString(APP_LOCALE, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</>}
                </p>
              </div>
              <span className={`pill ${device.paired ? "success" : ""}`}>{device.paired ? "Paired" : "Not paired"}</span>
              <span className="row-actions">
                <button className="outline-button" disabled={busyId === device.id} onClick={() => handleRegenerate(device)}>
                  Regenerate PIN
                </button>
                <button className="outline-button" disabled={busyId === device.id} onClick={() => handleToggleActive(device)}>
                  {device.active ? "Deactivate" : "Reactivate"}
                </button>
                <button className="icon-action reject" disabled={busyId === device.id} onClick={() => handleDelete(device)} aria-label={`Delete ${device.label}`} title="Delete device">
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </div>
          ))
        )}
        <section className="setting-card">
          <div>
            <b>Geolocation rule {geofence !== null && <span className={`pill ${geofence ? "success" : ""}`}>{geofence ? "On" : "Off"}</span>}</b>
            <p className="muted">
              {geofence
                ? "Phone clock-ins in office mode are blocked unless the phone is within the employee's approved location. Kiosk scans aren't affected."
                : "Phone clock-ins are allowed anywhere and only flagged Off-site / Unverified on the Attendance screen. Turn on to block them."}
            </p>
          </div>
          <label className="switch" aria-label="Geolocation rule">
            <input type="checkbox" checked={!!geofence} disabled={geofence === null || savingGeofence} onChange={(e) => handleGeofence(e.target.checked)} />
            <span />
          </label>
        </section>
      </section>
    </>
  );
}

function RegisterKioskModal({ onClose, onRegistered }: { onClose: () => void; onRegistered: (device: RegisteredDevice) => void }) {
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const device = await registerDevice(label);
      onRegistered(device);
    } catch (err) {
      setError(errorMessage(err, "Couldn't register the kiosk."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Register kiosk</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">Creates a restricted attendance device with a one-time PIN. Give the PIN to whoever sets up the shared tablet — it's shown once and can't be retrieved later, only regenerated.</p>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Device label
            <input required value={label} onChange={(e) => setLabel(e.target.value)} disabled={saving} placeholder="e.g. Front desk tablet" />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Registering…" : "Register"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function KioskPinModal({ label, pin, onClose }: { label: string; pin: string; onClose: () => void }) {
  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{label}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <p className="muted small">This PIN won't be shown again. Write it down or share it with whoever's setting up the device now.</p>
        <p className="kiosk-pin">{pin}</p>
        <div className="admin-modal-actions">
          <button className="primary-admin" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function Settings({ setNotice }: NoticeProps) {
  return (
    <section className="panel settings-panel">
      <Setting title="Company details" text="HR representative, leave year and date format" />
      <Setting title="Attendance rules" text="QR kiosk, mobile buttons, web check-in and geolocation" />
      <Setting title="Leave policies" text="Types, entitlements, approvals and holidays" />
      <Setting title="Audit log" text="Review sensitive platform activity" />
      <button className="primary-admin" onClick={() => setNotice("Settings persist directly to Supabase once the settings tables are added.")}>Save settings</button>
    </section>
  );
}

// ---- Recruitment ----

const jobStatusPill: Record<JobStatus, string> = { draft: "", open: "success", on_hold: "pending", closed: "danger" };

// <input type="datetime-local"> works in local time without a zone; the DB stores timestamptz.
function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(APP_LOCALE, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Recruitment({ setNotice, isHrAdmin, currentUserId }: NoticeProps & { isHrAdmin: boolean; currentUserId: string }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [editingJob, setEditingJob] = useState<Job | "new" | null>(null);
  const [openJobId, setOpenJobId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    listJobs()
      .then(setJobs)
      .catch((err) => setError(errorMessage(err, "Couldn't load jobs.")));
  }

  useEffect(() => {
    load();
  }, []);

  const visible =
    jobs?.filter(
      (job) =>
        (tab === "active" ? !job.archived : job.archived) &&
        matchesSearch(search, job.title, job.teamName, job.location, JOB_STATUS_LABELS[job.status], ...job.hiringTeam.map((m) => m.name)),
    ) ?? null;

  function handleExport() {
    if (!visible || visible.length === 0) {
      setNotice("No jobs to export.");
      return;
    }
    downloadCsv(
      `jobs-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Title", "Department", "Location", "Type", "Openings", "Status", "Applications", "Hiring team", "Created"],
      visible.map((job) => [
        job.title,
        job.teamName ?? "",
        job.location ?? "",
        EMPLOYMENT_TYPE_LABELS[job.employmentType],
        job.openings,
        JOB_STATUS_LABELS[job.status],
        job.applicationCount,
        job.hiringTeam.map((m) => m.name).join("; "),
        formatCsvDate(job.createdAt),
      ]),
    );
  }

  async function handleArchive(job: Job) {
    if (!job.archived && !window.confirm(`Archive "${job.title}"? It moves to the Archived tab; candidates are kept.`)) return;
    setBusyId(job.id);
    try {
      await setJobArchived(job.id, !job.archived);
      setNotice(job.archived ? `"${job.title}" restored.` : `"${job.title}" archived.`);
      load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't update the job."));
    } finally {
      setBusyId(null);
    }
  }

  const openJob = jobs?.find((j) => j.id === openJobId) ?? null;
  if (openJob) {
    return (
      <>
        {editingJob && (
          <JobModal
            job={editingJob === "new" ? null : editingJob}
            onClose={() => setEditingJob(null)}
            onSaved={(title) => {
              setEditingJob(null);
              setNotice(`"${title}" saved.`);
              load();
            }}
          />
        )}
        <JobPipeline
          job={openJob}
          isHrAdmin={isHrAdmin}
          currentUserId={currentUserId}
          setNotice={setNotice}
          onBack={() => {
            setOpenJobId(null);
            load();
          }}
          onEdit={() => setEditingJob(openJob)}
        />
      </>
    );
  }

  return (
    <>
      <Toolbar
        action={isHrAdmin ? "Add a job" : undefined}
        onAction={isHrAdmin ? () => setEditingJob("new") : undefined}
        onExport={handleExport}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search jobs"
      />
      {editingJob && (
        <JobModal
          job={editingJob === "new" ? null : editingJob}
          onClose={() => setEditingJob(null)}
          onSaved={(title) => {
            setEditingJob(null);
            setNotice(`"${title}" saved.`);
            load();
          }}
        />
      )}
      <div className="module-tabs">
        <button className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>Active</button>
        <button className={tab === "archived" ? "active" : ""} onClick={() => setTab("archived")}>Archived</button>
      </div>
      <p className="muted small">
        Open jobs are listed publicly on the <a href="/careers" target="_blank" rel="noreferrer">careers page</a>, where anyone can apply without signing in.
      </p>
      {error ? (
        <ErrorState message={error} />
      ) : !visible ? (
        <LoadingPanel />
      ) : visible.length === 0 ? (
        search.trim() ? (
          <EmptyPanel icon="search" title="No matches" note={`No jobs match "${search.trim()}".`} />
        ) : tab === "archived" ? (
          <EmptyPanel icon="archive" title="No archived jobs" note="Jobs you archive will appear here." />
        ) : (
          <EmptyPanel
            icon="userPlus"
            title="No jobs yet"
            note={isHrAdmin ? "Add a job to start tracking candidates." : "Jobs appear here once HR adds you to a hiring team."}
          />
        )
      ) : (
        <section className="panel">
          <div className="table-head cols-6">
            <b>Title</b><b>Applications</b><b>Department</b><b>Status</b><b>Hiring team</b><b className="actions-head">Actions</b>
          </div>
          {visible.map((job) => (
            <div className="table-row cols-6" key={job.id}>
              <span>
                <button className="link-button" onClick={() => setOpenJobId(job.id)}>{job.title}</button>
                <em className="asset-sub">
                  {EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                  {job.location ? ` · ${job.location}` : ""}
                  {job.openings > 1 ? ` · ${job.openings} openings` : ""}
                </em>
              </span>
              <span>{job.applicationCount}</span>
              <span>{job.teamName ?? "—"}</span>
              <span><span className={`pill ${jobStatusPill[job.status]}`}>{JOB_STATUS_LABELS[job.status]}</span></span>
              <span className="team-cell">{job.hiringTeam.length ? job.hiringTeam.map((m) => m.name).join(", ") : "—"}</span>
              <span className="row-actions">
                {isHrAdmin && (
                  <>
                    <button className="icon-action" disabled={busyId === job.id} onClick={() => setEditingJob(job)} aria-label={`Edit ${job.title}`} title="Edit">
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      className="icon-action"
                      disabled={busyId === job.id}
                      onClick={() => handleArchive(job)}
                      aria-label={job.archived ? `Restore ${job.title}` : `Archive ${job.title}`}
                      title={job.archived ? "Restore" : "Archive"}
                    >
                      <Icon name={job.archived ? "upload" : "archive"} size={15} />
                    </button>
                  </>
                )}
                <button className="icon-action" onClick={() => setOpenJobId(job.id)} aria-label={`Open ${job.title}`} title="Candidates">
                  <Icon name="chevronRight" size={15} />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function JobModal({ job, onClose, onSaved }: { job: Job | null; onClose: () => void; onSaved: (title: string) => void }) {
  const [title, setTitle] = useState(job?.title ?? "");
  const [teamId, setTeamId] = useState(job?.teamId ?? "");
  const [location, setLocation] = useState(job?.location ?? "");
  const [employmentType, setEmploymentType] = useState<EmploymentType>(job?.employmentType ?? "full_time");
  const [openings, setOpenings] = useState(String(job?.openings ?? 1));
  const [status, setStatus] = useState<JobStatus>(job?.status ?? "open");
  const [description, setDescription] = useState(job?.description ?? "");
  const [hiringTeamIds, setHiringTeamIds] = useState<string[]>(job?.hiringTeam.map((m) => m.id) ?? []);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [people, setPeople] = useState<AdminEmployee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listTeams().then(setTeams).catch(() => setTeams([]));
    listEmployees()
      .then((rows) => setPeople(rows.filter((r) => r.active && ["manager", "team_lead", "hr_admin"].includes(r.role))))
      .catch(() => setPeople([]));
  }, []);

  function toggleMember(id: string) {
    setHiringTeamIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const openingsNumber = Number(openings);
    if (!Number.isInteger(openingsNumber) || openingsNumber < 1) {
      setError("Openings must be a whole number of at least 1.");
      return;
    }
    setSaving(true);
    try {
      const input = { title, teamId: teamId || null, location, employmentType, openings: openingsNumber, status, description, hiringTeamIds };
      if (job) await updateJob(job.id, input);
      else await createJob(input);
      onSaved(title.trim());
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the job."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{job ? "Edit job" : "Add a job"}</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <h3 className="form-section">Job</h3>
          <label>
            Job title
            <input required value={title} onChange={(e) => setTitle(e.target.value)} disabled={saving} placeholder="e.g. Warehouse operative" />
          </label>
          <label>
            Department
            <select value={teamId} onChange={(e) => setTeamId(e.target.value)} disabled={saving}>
              <option value="">No department</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <label>
            Location <span className="field-optional">optional</span>
            <input value={location} onChange={(e) => setLocation(e.target.value)} disabled={saving} placeholder="e.g. Clondalkin, Dublin 22" />
          </label>
          <label>
            Employment type
            <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value as EmploymentType)} disabled={saving}>
              {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((t) => (
                <option key={t} value={t}>{EMPLOYMENT_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </label>
          <label>
            Openings
            <input type="number" min={1} step={1} required value={openings} onChange={(e) => setOpenings(e.target.value)} disabled={saving} />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as JobStatus)} disabled={saving}>
              {(Object.keys(JOB_STATUS_LABELS) as JobStatus[]).map((s) => (
                <option key={s} value={s}>{JOB_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </label>
          <label>
            Description <span className="field-optional">optional</span>
            <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} disabled={saving} placeholder="Responsibilities, requirements, shift pattern…" />
          </label>
          <h3 className="form-section">
            Hiring team <span className="field-optional">they can see this job&apos;s candidates, add notes and move stages</span>
          </h3>
          <div className="choice-grid">
            {people.length === 0 ? (
              <p className="muted small">No managers, team leads or HR admins to choose from.</p>
            ) : (
              people.map((p) => (
                <label key={p.id} className="choice-chip">
                  <input type="checkbox" checked={hiringTeamIds.includes(p.id)} onChange={() => toggleMember(p.id)} disabled={saving} />
                  <span>
                    {p.fullName}
                    <em>{p.role.replace("_", " ")}</em>
                  </span>
                </label>
              ))
            )}
          </div>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Saving…" : job ? "Save changes" : "Create job"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function JobPipeline({
  job,
  isHrAdmin,
  currentUserId,
  setNotice,
  onBack,
  onEdit,
}: NoticeProps & { job: Job; isHrAdmin: boolean; currentUserId: string; onBack: () => void; onEdit: () => void }) {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [openCandidateId, setOpenCandidateId] = useState<string | null>(null);

  function load() {
    listCandidates(job.id)
      .then(setCandidates)
      .catch((err) => setError(errorMessage(err, "Couldn't load candidates.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  function replaceCandidate(updated: Candidate) {
    setCandidates((prev) => prev?.map((c) => (c.id === updated.id ? updated : c)) ?? prev);
  }

  function handleExport() {
    if (!candidates || candidates.length === 0) {
      setNotice("No candidates to export.");
      return;
    }
    downloadCsv(
      `candidates-${job.title.replace(/\s+/g, "-").toLowerCase()}.csv`,
      ["Name", "Email", "Phone", "Source", "Stage", "Interview", "Added"],
      candidates.map((c) => [
        c.fullName,
        c.email ?? "",
        c.phone ?? "",
        c.source ?? "",
        CANDIDATE_STAGE_LABELS[c.stage],
        c.interviewAt ? formatDateTime(c.interviewAt) : "",
        formatCsvDate(c.createdAt),
      ]),
    );
  }

  const filtered = candidates?.filter((c) => matchesSearch(search, c.fullName, c.email, c.phone, c.source)) ?? null;
  const openCandidate = candidates?.find((c) => c.id === openCandidateId) ?? null;

  return (
    <>
      <button className="outline-button back-button" onClick={onBack}>
        <Icon name="arrowLeft" size={15} /> All jobs
      </button>
      <section className="panel job-summary">
        <div>
          <h2>{job.title}</h2>
          <p className="muted small">
            {[job.teamName, job.location, EMPLOYMENT_TYPE_LABELS[job.employmentType], job.openings > 1 ? `${job.openings} openings` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {job.hiringTeam.length > 0 && <p className="muted small">Hiring team: {job.hiringTeam.map((m) => m.name).join(", ")}</p>}
        </div>
        <div className="job-summary-side">
          <span className={`pill ${jobStatusPill[job.status]}`}>{JOB_STATUS_LABELS[job.status]}</span>
          {/* The careers page only lists open, unarchived jobs (list_public_jobs). */}
          {job.status === "open" && !job.archived && (
            <button
              className="outline-button"
              onClick={() => {
                const url = `${window.location.origin}/careers?job=${job.id}`;
                navigator.clipboard
                  .writeText(url)
                  .then(() => setNotice("Link to the public job posting copied."))
                  .catch(() => window.prompt("Copy the public job link:", url));
              }}
            >
              <Icon name="upload" size={15} /> Copy public link
            </button>
          )}
          {isHrAdmin && (
            <button className="outline-button" onClick={onEdit}><Icon name="edit" size={15} /> Edit job</button>
          )}
        </div>
      </section>
      <Toolbar
        action={isHrAdmin ? "Add candidate" : undefined}
        onAction={isHrAdmin ? () => setShowAdd(true) : undefined}
        onExport={handleExport}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search candidates"
      />
      {showAdd && (
        <AddCandidateModal
          jobId={job.id}
          onClose={() => setShowAdd(false)}
          onCreated={(candidate, warning) => {
            setShowAdd(false);
            setNotice(warning ?? `${candidate.fullName} added.`);
            load();
          }}
        />
      )}
      {openCandidate && (
        <CandidateModal
          candidate={openCandidate}
          job={job}
          isHrAdmin={isHrAdmin}
          currentUserId={currentUserId}
          setNotice={setNotice}
          onClose={() => setOpenCandidateId(null)}
          onChanged={replaceCandidate}
          onDeleted={() => {
            setOpenCandidateId(null);
            load();
          }}
        />
      )}
      {error ? (
        <ErrorState message={error} />
      ) : !filtered ? (
        <LoadingPanel />
      ) : candidates?.length === 0 ? (
        <EmptyPanel
          icon="users"
          title="No candidates yet"
          note={isHrAdmin ? "Add candidates as applications come in." : "HR hasn't added any candidates to this job yet."}
        />
      ) : (
        <div className="pipeline-board">
          {CANDIDATE_STAGES.map((stage) => {
            const inStage = filtered.filter((c) => c.stage === stage);
            return (
              <section key={stage} className={`pipeline-column stage-${stage}`}>
                <header>
                  <b>{CANDIDATE_STAGE_LABELS[stage]}</b>
                  <span className="pill">{inStage.length}</span>
                </header>
                {inStage.length === 0 ? (
                  <p className="pipeline-empty">—</p>
                ) : (
                  inStage.map((c) => (
                    <button key={c.id} className="candidate-card" onClick={() => setOpenCandidateId(c.id)}>
                      <b>{c.fullName}</b>
                      {c.email && <span>{c.email}</span>}
                      {c.interviewAt && stage === "interview" && (
                        <span className="candidate-card-meta"><Icon name="calendar" size={12} /> {formatDateTime(c.interviewAt)}</span>
                      )}
                      {c.hiredEmployeeId && <span className="candidate-card-meta"><Icon name="check" size={12} /> Employee created</span>}
                      {c.cvPath && <span className="candidate-card-meta"><Icon name="archive" size={12} /> CV</span>}
                    </button>
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function AddCandidateModal({
  jobId,
  onClose,
  onCreated,
}: {
  jobId: string;
  onClose: () => void;
  onCreated: (candidate: Candidate, warning?: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("");
  const [cv, setCv] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const candidate = await createCandidate(jobId, { fullName, email, phone, source });
      if (cv) {
        // The candidate exists at this point, so a failed upload is reported
        // rather than thrown -- retrying the whole form would create a duplicate.
        try {
          await uploadCandidateCv(candidate, cv);
        } catch (err) {
          onCreated(candidate, `${candidate.fullName} added, but the CV didn't upload: ${errorMessage(err, "unknown error")}. Open the candidate to try again.`);
          return;
        }
      }
      onCreated(candidate);
    } catch (err) {
      setError(errorMessage(err, "Couldn't add the candidate."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>Add candidate</h2>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Full name
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={saving} />
          </label>
          <label>
            Email <span className="field-optional">optional</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={saving} />
          </label>
          <label>
            Phone <span className="field-optional">optional</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={saving} />
          </label>
          <label>
            Source <span className="field-optional">optional</span>
            <input value={source} onChange={(e) => setSource(e.target.value)} disabled={saving} placeholder="e.g. Indeed, referral, walk-in" />
          </label>
          <label>
            CV <span className="field-optional">PDF or Word, up to 10 MB</span>
            <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setCv(e.target.files?.[0] ?? null)} disabled={saving} />
          </label>
          {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
          <div className="admin-modal-actions">
            <button type="button" className="outline-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-admin" type="submit" disabled={saving}>{saving ? "Adding…" : "Add candidate"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CandidateModal({
  candidate,
  job,
  isHrAdmin,
  currentUserId,
  setNotice,
  onClose,
  onChanged,
  onDeleted,
}: NoticeProps & {
  candidate: Candidate;
  job: Job;
  isHrAdmin: boolean;
  currentUserId: string;
  onClose: () => void;
  onChanged: (candidate: Candidate) => void;
  onDeleted: () => void;
}) {
  const [stage, setStage] = useState<CandidateStage>(candidate.stage);
  const [interviewAt, setInterviewAt] = useState(toLocalDateTimeInput(candidate.interviewAt));
  const [fullName, setFullName] = useState(candidate.fullName);
  const [email, setEmail] = useState(candidate.email ?? "");
  const [phone, setPhone] = useState(candidate.phone ?? "");
  const [source, setSource] = useState(candidate.source ?? "");
  const [notes, setNotes] = useState<CandidateNote[] | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState<"stage" | "details" | "note" | "cv" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hiring, setHiring] = useState(false);

  function loadNotes() {
    listCandidateNotes(candidate.id)
      .then(setNotes)
      .catch(() => setNotes([]));
  }

  useEffect(() => {
    loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidate.id]);

  // Hiring-team members can't move into or out of Hired (enforced server-side too).
  const stageLocked = !isHrAdmin && candidate.stage === "hired";
  const stageOptions = CANDIDATE_STAGES.filter((s) => isHrAdmin || s !== "hired" || candidate.stage === "hired");
  const stageDirty = stage !== candidate.stage || interviewAt !== toLocalDateTimeInput(candidate.interviewAt);
  const detailsDirty =
    fullName !== candidate.fullName || email !== (candidate.email ?? "") || phone !== (candidate.phone ?? "") || source !== (candidate.source ?? "");

  async function run<T>(kind: NonNullable<typeof busy>, fn: () => Promise<T>, fallback: string): Promise<T | undefined> {
    setBusy(kind);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(errorMessage(err, fallback));
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  async function saveStage() {
    const updated = await run("stage", () => setCandidateStage(candidate.id, stage, fromLocalDateTimeInput(interviewAt)), "Couldn't update the stage.");
    if (updated) {
      onChanged(updated);
      setNotice(`${updated.fullName} moved to ${CANDIDATE_STAGE_LABELS[updated.stage]}.`);
    }
  }

  async function saveDetails() {
    const updated = await run("details", () => updateCandidate(candidate.id, { fullName, email, phone, source }), "Couldn't save the details.");
    if (updated) {
      onChanged(updated);
      setNotice("Candidate details saved.");
    }
  }

  async function handleCvUpload(file: File) {
    const updated = await run("cv", () => uploadCandidateCv(candidate, file), "Couldn't upload the CV.");
    if (updated) {
      onChanged(updated);
      setNotice("CV uploaded.");
    }
  }

  async function openCv() {
    if (!candidate.cvPath) return;
    // Open the tab synchronously so popup blockers allow it, then point it at the signed URL.
    const tab = window.open("about:blank", "_blank");
    const url = await run("cv", () => getCandidateCvUrl(candidate.cvPath!), "Couldn't open the CV.");
    if (url && tab) tab.location.href = url;
    else tab?.close();
  }

  async function addNote() {
    if (!noteDraft.trim()) return;
    const ok = await run("note", () => addCandidateNote(candidate.id, noteDraft).then(() => true), "Couldn't add the note.");
    if (ok) {
      setNoteDraft("");
      loadNotes();
    }
  }

  async function removeNote(note: CandidateNote) {
    if (!window.confirm("Delete this note?")) return;
    const ok = await run("note", () => deleteCandidateNote(note.id).then(() => true), "Couldn't delete the note.");
    if (ok) loadNotes();
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${candidate.fullName}? Their CV and notes are deleted too. This can't be undone.`)) return;
    const ok = await run("delete", () => deleteCandidate(candidate).then(() => true), "Couldn't delete the candidate.");
    if (ok) {
      setNotice(`${candidate.fullName} deleted.`);
      onDeleted();
    }
  }

  if (hiring) {
    return (
      <AddEmployeeModal
        initial={{ fullName: candidate.fullName, email: candidate.email ?? "", teamId: job.teamId, phoneNumber: candidate.phone ?? "" }}
        onClose={() => setHiring(false)}
        onCreated={async (employee) => {
          setHiring(false);
          try {
            await linkHiredEmployee(candidate.id, employee.id);
            onChanged({ ...candidate, hiredEmployeeId: employee.id });
            setNotice(`${employee.fullName} is now an employee. They'll receive an email to set their password.`);
          } catch (err) {
            setNotice(`${employee.fullName} was created as an employee, but linking them to the candidate failed: ${errorMessage(err, "unknown error")}`);
          }
        }}
      />
    );
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div>
            <h2>{candidate.fullName}</h2>
            <p className="muted small">{job.title} · added {formatDate(candidate.createdAt.slice(0, 10))}</p>
          </div>
          <button className="icon-action" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>

        <div className="candidate-layout">
          <div>
            <h3 className="form-section">Stage</h3>
            <div className="admin-login-form candidate-stage-form">
              <label>
                Stage
                <select value={stage} onChange={(e) => setStage(e.target.value as CandidateStage)} disabled={stageLocked || busy !== null}>
                  {stageOptions.map((s) => (
                    <option key={s} value={s}>{CANDIDATE_STAGE_LABELS[s]}</option>
                  ))}
                </select>
                {stageLocked && <small className="field-hint">Only HR can change a hired candidate&apos;s stage.</small>}
              </label>
              <label>
                Interview <span className="field-optional">optional</span>
                <input type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} disabled={stageLocked || busy !== null} />
              </label>
            </div>
            {stageDirty && (
              <button className="primary-admin" onClick={saveStage} disabled={busy !== null}>
                {busy === "stage" ? "Saving…" : "Save stage"}
              </button>
            )}

            {candidate.stage === "hired" && isHrAdmin && (
              <div className={`hire-callout${candidate.hiredEmployeeId ? " done" : ""}`}>
                {candidate.hiredEmployeeId ? (
                  <><Icon name="check" size={16} /> Employee record created.</>
                ) : (
                  <>
                    <span>Hired — create their employee record so they can be invited.</span>
                    <button className="primary-admin" onClick={() => setHiring(true)}>
                      <Icon name="userPlus" size={15} /> Create employee
                    </button>
                  </>
                )}
              </div>
            )}

            <h3 className="form-section">Details</h3>
            <div className="admin-login-form candidate-details-form">
              <label>
                Full name
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={!isHrAdmin || busy !== null} />
              </label>
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!isHrAdmin || busy !== null} />
              </label>
              <label>
                Phone
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!isHrAdmin || busy !== null} />
              </label>
              <label>
                Source
                <input value={source} onChange={(e) => setSource(e.target.value)} disabled={!isHrAdmin || busy !== null} />
              </label>
            </div>
            {isHrAdmin && detailsDirty && (
              <button className="primary-admin" onClick={saveDetails} disabled={busy !== null || !fullName.trim()}>
                {busy === "details" ? "Saving…" : "Save details"}
              </button>
            )}

            <h3 className="form-section">CV</h3>
            <div className="cv-row">
              {candidate.cvPath ? (
                <button className="outline-button" onClick={openCv} disabled={busy !== null}>
                  <Icon name="download" size={15} /> View CV
                </button>
              ) : (
                <span className="muted small">No CV uploaded.</span>
              )}
              {isHrAdmin && (
                <label className="outline-button file-button">
                  <Icon name="upload" size={15} /> {candidate.cvPath ? "Replace" : "Upload"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    disabled={busy !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) handleCvUpload(file);
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <h3 className="form-section">Notes</h3>
            <div className="admin-login-form note-form">
              <textarea rows={3} value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Interview feedback, call notes…" disabled={busy !== null} />
            </div>
            <button className="outline-button" onClick={addNote} disabled={busy !== null || !noteDraft.trim()}>
              {busy === "note" ? "Saving…" : "Add note"}
            </button>
            <ul className="note-list">
              {notes === null ? (
                <li className="muted small">Loading…</li>
              ) : notes.length === 0 ? (
                <li className="muted small">No notes yet.</li>
              ) : (
                notes.map((note) => (
                  <li key={note.id}>
                    <div className="note-meta">
                      <b>{note.authorName ?? "Unknown"}</b>
                      <span>{formatDateTime(note.createdAt)}</span>
                      {(isHrAdmin || note.authorId === currentUserId) && (
                        <button className="purge-link" onClick={() => removeNote(note)} disabled={busy !== null}>Delete</button>
                      )}
                    </div>
                    <p>{note.body}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        {error && <p className="form-error"><Icon name="warning" size={14} />{error}</p>}
        <div className="admin-modal-actions">
          {isHrAdmin && (
            <button className="outline-button danger-outline" onClick={handleDelete} disabled={busy !== null}>
              <Icon name="trash" size={15} /> Delete candidate
            </button>
          )}
          <span className="toolbar-spacer" />
          <button className="outline-button" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function Toolbar({
  action,
  onAction,
  onExport,
  exporting,
  onImport,
  search,
  onSearch,
  searchPlaceholder = "Search",
}: {
  // Optional so a module can render the toolbar without a primary action --
  // e.g. the staff directory for supervisors, who may look but not add.
  action?: string;
  onAction?: () => void;
  onExport?: () => void;
  exporting?: boolean;
  onImport?: () => void;
  // The search box only renders for modules that actually filter on it -- a
  // search field that does nothing reads as a broken product.
  search?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
}) {
  return (
    <div className="toolbar">
      {onSearch && (
        <div className="search-input">
          <Icon name="search" size={15} />
          <input type="search" placeholder={searchPlaceholder} aria-label={searchPlaceholder} value={search ?? ""} onChange={(e) => onSearch(e.target.value)} />
        </div>
      )}
      <span className="toolbar-spacer" />
      {onExport && (
        <button className="outline-button" onClick={onExport} disabled={exporting}>
          <Icon name="download" size={15} /> {exporting ? "Exporting…" : "Export"}
        </button>
      )}
      {onImport && (
        <button className="outline-button" onClick={onImport}>
          <Icon name="upload" size={15} /> Import
        </button>
      )}
      {action && onAction && (
        <button className="primary-admin" onClick={onAction}><Icon name="plus" size={15} /> {action}</button>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <section className="stat">
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{note}</small>
    </section>
  );
}

function Setting({ title, text }: { title: string; text: string }) {
  return (
    <button>
      <span><b>{title}</b><small>{text}</small></span>
      <Icon name="chevronRight" size={16} className="muted-icon" />
    </button>
  );
}

function LoadingPanel() {
  return (
    <section className="panel loading-panel">
      <Icon name="spinner" size={20} className="spin" />
      <span className="muted">Loading…</span>
    </section>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <section className="panel error-panel">
      <Icon name="warning" size={18} />
      <span>{message}</span>
    </section>
  );
}

function EmptyPanel({ icon, title, note }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; note: string }) {
  return (
    <section className="panel empty-panel">
      <Icon name={icon} size={30} className="muted-icon" />
      <h2>{title}</h2>
      <p className="muted">{note}</p>
    </section>
  );
}

// Case-insensitive "every word appears somewhere" match across the given fields,
// so "max ops" finds Max Murashov on the Operations team.
// Name / Surname columns for CSV exports. Export rows only carry the display
// name, so the stored split is looked up from the directory; anyone missing
// from it (e.g. outside a manager's scope) falls back to splitting the name.
async function loadExportNames(): Promise<(employeeId: string, fullName: string) => [string, string]> {
  const employees = await listEmployees().catch(() => [] as AdminEmployee[]);
  const byId = new Map(employees.map((e) => [e.id, e]));
  return (employeeId, fullName) => {
    const parts = byId.get(employeeId) ?? splitFullName(fullName);
    return [parts.firstName, parts.lastName];
  };
}

function matchesSearch(query: string, ...fields: Array<string | null | undefined>) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => haystack.includes(w));
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

function stateLabel(state: string) {
  return { not_started: "⏳ Not started", working: "🟢 Working", on_break: "☕ On break", on_lunch: "🍽️ On lunch", complete: "✅ Complete" }[state] ?? state;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString(APP_LOCALE, { hour: "2-digit", minute: "2-digit" });
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(APP_LOCALE, { day: "2-digit", month: "short" });
}

function formatDaysValue(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function leaveStatusClass(status: string) {
  return { approved: "success", rejected: "danger", pending: "pending", cancelled: "" }[status] ?? "";
}
