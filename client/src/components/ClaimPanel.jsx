import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Check, X, PackageCheck, Clock } from "lucide-react";
import api from "../api";
import { fmtDate } from "../constants";

const MAX_ATTEMPTS = 3;

const chip = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
};

function ClaimForm({ item }) {
  const [claims, setClaims] = useState(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    api
      .get("/claims/mine")
      .then((res) => setClaims(res.data.filter((c) => c.item === item._id)))
      .catch(() => setClaims([]));
  }, [item._id]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/claims", { itemId: item._id, answer });
      setAnswer("");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not send your claim");
    } finally {
      setLoading(false);
    }
  };

  if (claims === null) return <p className="mt-4 text-slate-500">Loading...</p>;

  if (claims.some((c) => c.status === "approved")) {
    return (
      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-800">
        <Check className="mt-0.5 h-5 w-5 shrink-0" />
        <p>Your claim was approved. The finder will arrange the handover with you.</p>
      </div>
    );
  }

  if (claims.some((c) => c.status === "pending")) {
    return (
      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-amber-50 p-5 text-amber-800">
        <Clock className="mt-0.5 h-5 w-5 shrink-0" />
        <p>Your claim is waiting for the finder to review. You will get a notification.</p>
      </div>
    );
  }

  if (!["open", "matched"].includes(item.status)) {
    return <p className="mt-4 rounded-2xl bg-slate-100 p-5 text-slate-600">This item is no longer available.</p>;
  }

  if (claims.length >= MAX_ATTEMPTS) {
    return <p className="mt-4 rounded-2xl bg-slate-100 p-5 text-slate-600">You have used all {MAX_ATTEMPTS} attempts for this item.</p>;
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-start gap-3 text-slate-700">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
        <div>
          <p className="text-sm text-slate-500">The finder asks:</p>
          <p className="font-semibold text-slate-900">
            {item.verificationQuestion || "Describe something only the owner would know."}
          </p>
        </div>
      </div>

      {claims.length > 0 && (
        <p className="mt-3 text-sm text-rose-600">
          Your previous answer was not approved. Attempt {claims.length + 1} of {MAX_ATTEMPTS}.
        </p>
      )}
      {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <input
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="Your answer"
        required
        className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
      />
      <button
        disabled={loading}
        className="mt-4 rounded-xl bg-linear-to-r from-indigo-600 to-fuchsia-600 px-6 py-3 font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Sending..." : "This is mine, send claim"}
      </button>
    </form>
  );
}

function ClaimsReview({ item, onChange }) {
  const [claims, setClaims] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .get(`/claims/item/${item._id}`)
      .then((res) => setClaims(res.data))
      .catch(() => setClaims([]));
  }, [item._id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (url) => {
    setError("");
    try {
      await api.put(url);
      load();
      onChange();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    }
  };

  const markReturned = () => {
    if (window.confirm("Confirm that the item has been handed over?")) {
      act(`/claims/item/${item._id}/return`);
    }
  };

  if (claims === null) return <p className="mt-4 text-slate-500">Loading...</p>;

  const canReview = ["open", "matched"].includes(item.status);

  return (
    <div className="mt-4 space-y-4">
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {item.status === "claimed" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-800">
          <p>You approved a claim. Hand the item over, then confirm.</p>
          <button onClick={markReturned} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700">
            <PackageCheck className="h-4 w-4" /> Mark as returned
          </button>
        </div>
      )}

      {item.status === "returned" && (
        <p className="rounded-2xl bg-emerald-50 p-5 text-emerald-800">
          This item was returned to its owner. Thank you for helping. You earned 10 trust points.
        </p>
      )}

      {claims.length === 0 ? (
        <p className="rounded-2xl bg-slate-100 p-5 text-slate-600">
          No claims yet. You will be notified when someone claims this item.
        </p>
      ) : (
        claims.map((c) => (
          <div key={c._id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-slate-900">
                {c.claimant?.name}
                <span className="ml-2 text-sm font-normal text-slate-400">{fmtDate(c.createdAt)}</span>
              </p>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${chip[c.status]}`}>
                {c.status}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-500">Their answer</p>
            <p className="font-medium text-slate-900">{c.answer}</p>

            <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${c.answerMatches ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
              {c.answerMatches ? "Matches your answer" : "Does not match your answer"}
            </p>

            {c.status === "pending" && canReview && (
              <div className="mt-4 flex gap-3">
                <button onClick={() => act(`/claims/${c._id}/approve`)} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 font-medium text-white hover:bg-emerald-700">
                  <Check className="h-4 w-4" /> Approve
                </button>
                <button onClick={() => act(`/claims/${c._id}/reject`)} className="flex items-center gap-2 rounded-xl border border-red-200 px-5 py-2 font-medium text-red-600 hover:bg-red-50">
                  <X className="h-4 w-4" /> Reject
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default function ClaimPanel({ item, isOwner, onChange }) {
  if (item.type === "lost") {
    if (isOwner) return null;
    return (
      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-xl font-bold text-slate-900">Did you find this item?</h2>
        <p className="mt-1 text-slate-500">
          Report it as found. We will match it with this report and notify the owner.
        </p>
        <Link to="/report/found" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700">
          Report a found item
        </Link>
      </section>
    );
  }

  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-bold text-slate-900">
        {isOwner ? "Claims on your item" : "Claim this item"}
      </h2>
      {isOwner ? <ClaimsReview item={item} onChange={onChange} /> : <ClaimForm item={item} />}
    </section>
  );
}