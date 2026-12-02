import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users, PackageSearch, PackageCheck, Package, ShieldCheck, Clock, Trash2, Ban, Check,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { fmtDate } from "../constants";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Users" },
  { id: "reports", label: "Reports" },
];

const statusStyle = {
  open: "bg-slate-100 text-slate-600",
  matched: "bg-amber-100 text-amber-700",
  claimed: "bg-sky-100 text-sky-700",
  returned: "bg-emerald-100 text-emerald-700",
};

function Stat({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-4 font-display text-3xl font-bold text-slate-900">{value}</p>
      <p className="text-sm font-medium text-slate-600">{label}</p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, u, i] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/users"),
        api.get("/admin/items"),
      ]);
      setStats(s.data);
      setUsers(u.data);
      setItems(i.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load admin data");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleBlock = async (u) => {
    const action = u.isBlocked ? "unblock" : "block";
    if (!window.confirm(`Do you want to ${action} ${u.name}?`)) return;
    try {
      await api.put(`/admin/users/${u._id}/block`, { blocked: !u.isBlocked });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update the user");
    }
  };

  const removeItem = async (item) => {
    if (!window.confirm(`Delete the report "${item.title}"?`)) return;
    try {
      await api.delete(`/items/${item._id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete the report");
    }
  };

  const maxCategory = stats?.byCategory?.[0]?.count || 1;
  const maxDaily = Math.max(...(stats?.daily || []).map((d) => d.count), 1);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-slate-900">Admin dashboard</h1>
      <p className="mt-1 text-slate-500">Monitor activity and keep the platform safe.</p>

      <div className="mt-6 flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${
              tab === t.id ? "bg-indigo-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="mt-6 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
      {!stats && !error && <p className="mt-12 text-center text-slate-500">Loading...</p>}

      {stats && tab === "overview" && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat icon={Users} label="Users" value={stats.users} tone="bg-indigo-100 text-indigo-600" />
            <Stat icon={Package} label="Total reports" value={stats.items} sub={`${stats.lost} lost, ${stats.found} found`} tone="bg-sky-100 text-sky-600" />
            <Stat icon={PackageSearch} label="Open reports" value={stats.open} tone="bg-amber-100 text-amber-600" />
            <Stat icon={PackageCheck} label="Items returned" value={stats.returned} tone="bg-emerald-100 text-emerald-600" />
            <Stat icon={ShieldCheck} label="Total claims" value={stats.claims} tone="bg-fuchsia-100 text-fuchsia-600" />
            <Stat icon={Clock} label="Claims waiting" value={stats.pendingClaims} tone="bg-rose-100 text-rose-600" />
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Reports by category</h2>
              {stats.byCategory.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No reports yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {stats.byCategory.map((c) => (
                    <div key={c.category}>
                      <div className="flex justify-between text-sm">
                        <span className="capitalize text-slate-700">{c.category}</span>
                        <span className="font-medium text-slate-900">{c.count}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-linear-to-r from-indigo-600 to-fuchsia-600"
                          style={{ width: `${(c.count / maxCategory) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Reports in the last 7 days</h2>
              <div className="mt-6 flex h-44 items-end gap-3">
                {stats.daily.map((d) => (
                  <div key={d.date} className="flex flex-1 flex-col items-center justify-end gap-2">
                    <span className="text-xs font-medium text-slate-600">{d.count}</span>
                    <div
                      className="w-full rounded-t-lg bg-indigo-500"
                      style={{ height: `${Math.max((d.count / maxDaily) * 100, 3)}%` }}
                    />
                    <span className="text-xs text-slate-400">
                      {new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {stats && tab === "users" && (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="border-b border-slate-100 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Reports</th>
                <th className="px-4 py-3 font-medium">Trust</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const self = String(u._id) === String(user.id);
                return (
                  <tr key={u._id} className="border-b border-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {u.name}
                      {u.role === "admin" && (
                        <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">admin</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-slate-600">{u.reports}</td>
                    <td className="px-4 py-3 text-slate-600">{u.trustScore}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${u.isBlocked ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {u.isBlocked ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!self && u.role !== "admin" && (
                        <button
                          onClick={() => toggleBlock(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1 text-sm font-medium ${
                            u.isBlocked
                              ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              : "border-red-200 text-red-600 hover:bg-red-50"
                          }`}
                        >
                          {u.isBlocked ? <Check className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                          {u.isBlocked ? "Unblock" : "Block"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {stats && tab === "reports" && (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="border-b border-slate-100 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Reported by</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i._id} className="border-b border-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{i.title}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold text-white ${i.type === "lost" ? "bg-rose-500" : "bg-emerald-500"}`}>
                      {i.type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${statusStyle[i.status]}`}>{i.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{i.reportedBy?.name || "Deleted user"}</td>
                  <td className="px-4 py-3 text-slate-600">{fmtDate(i.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link to={`/items/${i._id}`} className="rounded-lg border border-slate-200 px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        View
                      </Link>
                      <button
                        onClick={() => removeItem(i)}
                        aria-label="Delete report"
                        className="rounded-lg border border-red-200 px-3 py-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}