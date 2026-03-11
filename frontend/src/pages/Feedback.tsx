import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  Star,
  Send,
  Download,
  Search,
  ChevronUp,
  ChevronDown,
  BarChart3,
  ThumbsUp,
  ThumbsDown,
  Inbox,
  Loader2,
  CheckCircle2,
} from "lucide-react";

// ---------- types ----------
interface FeedbackEntry {
  id: number;
  timestamp: string;
  email: string;
  category: string;
  feedback: string;
  rating: number;
  email_sent: boolean;
}

interface FeedbackStats {
  total: number;
  average_rating: number;
  positive: number;
  neutral: number;
  negative: number;
  by_category: Record<string, { count: number; average_rating: number }>;
}

// ---------- constants ----------
const CATEGORIES = ["Chatbot", "Advising", "Tutoring", "General"];
const API_BASE_URL = "http://localhost:8000/api/feedback";

// ---------- helpers ----------
function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------- star rating ----------
function StarRating({ 
  value, 
  onChange, 
  readonly = false 
}: { 
  value: number; 
  onChange?: (v: number) => void; 
  readonly?: boolean 
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          disabled={readonly}
          className="transition-transform hover:scale-110 disabled:cursor-default"
          onMouseEnter={() => !readonly && setHover(s)}
          onMouseLeave={() => !readonly && setHover(0)}
          onClick={() => onChange?.(s)}
        >
          <Star
            className={`h-6 w-6 transition-colors ${
              s <= (hover || value) 
                ? "fill-warning text-warning" 
                : "text-muted-foreground/40"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

// ---------- inline stars for table ----------
function InlineStars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star 
          key={s} 
          className={`h-3.5 w-3.5 ${
            s <= rating 
              ? "fill-warning text-warning" 
              : "text-muted-foreground/30"
          }`} 
        />
      ))}
    </span>
  );
}

// ================================================================
// MAIN COMPONENT
// ================================================================
export default function Feedback() {
  const [activeTab, setActiveTab] = useState("feedback");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is admin
    const checkAdminStatus = async () => {
      const token = localStorage.getItem("access_token");
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch("http://localhost:8000/api/auth/me/", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          console.log("User data:", data); // Debug log
          const adminStatus = Boolean(data.is_staff || data.is_superuser);
          console.log("Is admin:", adminStatus); // Debug log
          setIsAdmin(adminStatus);
        }
      } catch (error) {
        console.error("Error checking admin status:", error);
      } finally {
        setLoading(false);
      }
    };

    checkAdminStatus();
  }, []);

  return (
    <div className="space-y-6 p-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          ADVISE Feedback
        </h1>
        <p className="text-muted-foreground mt-1">Help us improve your experience</p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Admin toggle */}
          {isAdmin && (
            <div className="flex justify-center">
              <div className="inline-flex rounded-xl bg-white/[0.02] border border-white/[0.06] p-1 gap-1">
                <button
                  onClick={() => setActiveTab("feedback")}
                  className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                    activeTab === "feedback"
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 shadow-[0_0_15px_rgba(6,182,212,0.06)]"
                      : "text-slate-500 hover:text-slate-400"
                  }`}
                >
                  Submit Feedback
                </button>
                <button
                  onClick={() => setActiveTab("admin")}
                  className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                    activeTab === "admin"
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 shadow-[0_0_15px_rgba(6,182,212,0.06)]"
                      : "text-slate-500 hover:text-slate-400"
                  }`}
                >
                  <BarChart3 className="h-4 w-4 inline mr-1.5" />
                  Admin Dashboard
                </button>
              </div>
            </div>
          )}

          {activeTab === "feedback" && <FeedbackForm />}
          {activeTab === "admin" && isAdmin && <AdminPanel />}
        </div>
      )}
    </div>
  );
}

// ================================================================
// FEEDBACK FORM
// ================================================================
function FeedbackForm() {
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load user email if available
  useEffect(() => {
    const loadUserEmail = async () => {
      const token = localStorage.getItem("access_token");
      if (!token) return;

      try {
        const response = await fetch("http://localhost:8000/api/auth/me/", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setEmail(data.email || "");
        }
      } catch (error) {
        console.error("Error loading user email:", error);
      }
    };

    loadUserEmail();
  }, []);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      e.email = "Valid email is required";
    }
    if (rating === 0) e.rating = "Please select a rating";
    if (!feedback.trim()) e.feedback = "Feedback is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/submit/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          category,
          rating,
          feedback: feedback.trim(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setEmail("");
        setCategory(CATEGORIES[0]);
        setRating(0);
        setFeedback("");
        setErrors({});
        setSuccess(true);
        toast({ 
          title: "✅ Feedback submitted!", 
          description: data.message || "Thank you for your input." 
        });
        setTimeout(() => setSuccess(false), 5000);
      } else {
        toast({ 
          title: "❌ Submission failed", 
          description: data.message || "Please try again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({ 
        title: "❌ Network error", 
        description: "Could not submit feedback. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Success Banner */}
      {success && (
        <div className="mb-6 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-sm text-emerald-400">
            Thank you! Your feedback has been submitted. Check your email for confirmation.
          </p>
        </div>
      )}

      {/* Form Card */}
      <div className="glass-card rounded-2xl p-8 space-y-6">
        {/* Email */}
        <div>
          <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
            Email
          </label>
          <Input
            type="email"
            placeholder="Enter your university email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`bg-slate-800/25 border-white/[0.04] rounded-xl ${errors.email ? "border-destructive" : ""}`}
          />
          {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
        </div>

        {/* Category */}
        <div>
          <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
            Category
          </label>
          <div className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-4 py-2.5 rounded-xl text-[11px] font-medium transition-all ${
                  category === cat
                    ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 shadow-[0_0_15px_rgba(6,182,212,0.06)]"
                    : "bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Star Rating */}
        <div>
          <label className="block text-[10px] font-medium text-slate-500 mb-3 uppercase tracking-[0.15em]">
            Rating
          </label>
          <div className="flex items-center gap-2 justify-center">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                className="p-1 transition-transform hover:scale-110"
                onMouseEnter={() => setHover(s)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(s)}
              >
                <Star
                  className={`w-8 h-8 transition-colors ${
                    s <= (hover || rating)
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-700"
                  }`}
                />
              </button>
            ))}
          </div>
          {rating > 0 && (
            <p className="text-center text-[10px] text-slate-500 mt-2">
              {["", "Poor", "Fair", "Good", "Very Good", "Excellent"][rating]}
            </p>
          )}
          {errors.rating && <p className="text-xs text-destructive text-center mt-1">{errors.rating}</p>}
        </div>

        {/* Feedback */}
        <div>
          <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
            Your Feedback
          </label>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={4}
            placeholder="Tell us what you think..."
            className={`w-full px-4 py-3 bg-slate-800/40 border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/20 resize-none transition-colors ${
              errors.feedback ? "border-destructive" : ""
            }`}
          />
          {errors.feedback && <p className="text-xs text-destructive mt-1">{errors.feedback}</p>}
        </div>

        {/* Submit */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500
                     text-white font-semibold text-sm
                     hover:shadow-[0_0_30px_rgba(6,182,212,0.2)]
                     active:scale-[0.98] transition-all duration-300
                     flex items-center justify-center gap-2
                     disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting…
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Submit Feedback
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ================================================================
// ADMIN PANEL
// ================================================================
function AdminPanel() {
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<"timestamp" | "email" | "category" | "rating">("timestamp");
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  useEffect(() => {
    loadFeedbackData();
  }, []);

  const loadFeedbackData = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    try {
      const [feedbackRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/all/`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/statistics/`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (feedbackRes.ok) {
        const data = await feedbackRes.json();
        setEntries(data);
      }

      if (statsRes.ok) {
        const data = await statsRes.json();
        setStats(data);
      }
    } catch (error) {
      console.error("Error loading feedback data:", error);
      toast({
        title: "Error loading data",
        description: "Could not load feedback data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Filter + sort
  const filtered = useMemo(() => {
    let list = entries;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (e) =>
          e.email.toLowerCase().includes(q) ||
          e.feedback.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (typeof av === "number" && typeof bv === "number") {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc 
        ? String(av).localeCompare(String(bv)) 
        : String(bv).localeCompare(String(av));
    });
    return list;
  }, [entries, search, sortCol, sortAsc]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggleSort = (col: typeof sortCol) => {
    if (sortCol === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(col);
      setSortAsc(true);
    }
  };

  const SortIcon = ({ col }: { col: typeof sortCol }) =>
    sortCol === col ? (
      sortAsc ? (
        <ChevronUp className="h-3 w-3 inline" />
      ) : (
        <ChevronDown className="h-3 w-3 inline" />
      )
    ) : null;

  const downloadCSV = () => {
    const header = "Timestamp,Email,Category,Rating,Feedback,Email Sent\n";
    const rows = entries
      .map((e) => 
        `"${e.timestamp}","${e.email}","${e.category}",${e.rating},"${e.feedback.replace(/"/g, '""')}",${e.email_sent}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `advise-feedback-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          icon={<BarChart3 className="h-5 w-5 text-primary" />} 
          label="Total Submissions" 
          value={stats?.total || 0} 
        />
        <MetricCard 
          icon={<Star className="h-5 w-5 fill-warning text-warning" />} 
          label="Average Rating" 
          value={(stats?.average_rating || 0).toFixed(2)} 
        />
        <MetricCard 
          icon={<ThumbsUp className="h-5 w-5 text-success" />} 
          label="Positive (4-5 ⭐)" 
          value={stats?.positive || 0} 
          accent="success" 
        />
        <MetricCard 
          icon={<ThumbsDown className="h-5 w-5 text-destructive" />} 
          label="Negative (1-2 ⭐)" 
          value={stats?.negative || 0} 
          accent="destructive" 
        />
      </div>
      
      {stats && stats.neutral > 0 && (
        <p className="text-xs text-muted-foreground">
          Neutral (3 ⭐): {stats.neutral}
        </p>
      )}

      {/* Table */}
      {entries.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="py-16 text-center space-y-2">
            <Inbox className="h-10 w-10 mx-auto text-muted-foreground/50" />
            <p className="text-muted-foreground font-medium">No feedback submitted yet.</p>
            <p className="text-xs text-muted-foreground">
              Feedback will appear here once students submit their responses.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <CardTitle className="text-base">All Feedback</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    className="pl-8 h-8 w-52 text-xs" 
                    placeholder="Search…" 
                    value={search} 
                    onChange={(e) => { 
                      setSearch(e.target.value); 
                      setPage(0); 
                    }} 
                  />
                </div>
                <Button variant="outline" size="sm" onClick={downloadCSV}>
                  <Download className="h-4 w-4 mr-1" /> CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-3">
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead 
                      className="cursor-pointer select-none" 
                      onClick={() => toggleSort("timestamp")}
                    >
                      Timestamp <SortIcon col="timestamp" />
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer select-none" 
                      onClick={() => toggleSort("email")}
                    >
                      Email <SortIcon col="email" />
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer select-none" 
                      onClick={() => toggleSort("category")}
                    >
                      Category <SortIcon col="category" />
                    </TableHead>
                    <TableHead>Feedback</TableHead>
                    <TableHead 
                      className="cursor-pointer select-none" 
                      onClick={() => toggleSort("rating")}
                    >
                      Rating <SortIcon col="rating" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.map((entry) => (
                    <TableRow key={entry.id} className="hover:bg-muted/50">
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDate(entry.timestamp)}
                      </TableCell>
                      <TableCell className="text-xs">{entry.email}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {entry.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[250px]">
                        <p
                          className={`text-xs cursor-pointer ${
                            expandedId === entry.id ? "" : "line-clamp-2"
                          }`}
                          onClick={() => 
                            setExpandedId(expandedId === entry.id ? null : entry.id)
                          }
                        >
                          {entry.feedback}
                        </p>
                      </TableCell>
                      <TableCell>
                        <InlineStars rating={entry.rating} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {pageCount > 1 && (
              <div className="flex items-center justify-center gap-2 pt-3">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  disabled={page === 0} 
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  {page + 1} / {pageCount}
                </span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  disabled={page >= pageCount - 1} 
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------- metric card ----------
function MetricCard({ 
  icon, 
  label, 
  value, 
  accent 
}: { 
  icon: React.ReactNode; 
  label: string; 
  value: string | number; 
  accent?: string;
}) {
  return (
    <Card className="glass-card">
      <CardContent className="p-4 flex flex-col items-center text-center gap-1">
        {icon}
        <span 
          className={`text-2xl font-bold ${
            accent === "success" 
              ? "text-success" 
              : accent === "destructive" 
              ? "text-destructive" 
              : "text-foreground"
          }`}
        >
          {value}
        </span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </CardContent>
    </Card>
  );
}
