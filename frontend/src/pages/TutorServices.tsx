import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  Star, 
  Clock, 
  Calendar, 
  Video, 
  BookOpen, 
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Loader2
} from "lucide-react";
import { useState, useEffect } from "react";

// Tutor app URLs (Render deployment)
const TUTOR_APP_URL = "https://aurak-tutoring-frontend.onrender.com";
const TUTOR_API_URL = "https://aurak-tutoring-backend.onrender.com";

interface TutorStats {
  tutors: number;
  sessions: number;
  subjects: number;
}

interface Tutor {
  id: number;
  name: string;
  email: string;
  bio: string;
  avg_rating: string;
  experience_years: number;
  avatar_url?: string;
}

const features = [
  {
    icon: Video,
    title: "Online & In-Person",
    description: "Choose between virtual sessions or face-to-face meetings at our learning centers"
  },
  {
    icon: Calendar,
    title: "Flexible Scheduling",
    description: "Book sessions that fit your schedule with our easy-to-use booking system"
  },
  {
    icon: BookOpen,
    title: "All Subjects",
    description: "Get help with any course from qualified tutors specialized in your field"
  },
  {
    icon: MessageCircle,
    title: "24/7 Support",
    description: "Quick questions answered anytime through our messaging platform"
  },
];

const stats = [
  { value: "500+", label: "Active Tutors" },
  { value: "10,000+", label: "Sessions Completed" },
  { value: "4.8/5", label: "Average Rating" },
  { value: "95%", label: "Success Rate" },
];

const TutorServices = () => {
  const [tutorStats, setTutorStats] = useState<TutorStats | null>(null);
  const [featuredTutors, setFeaturedTutors] = useState<Tutor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTutorData = async () => {
      try {
        console.log('Fetching tutor data from:', TUTOR_API_URL);
        
        // Fetch stats from tutor app API
        const statsResponse = await fetch(`${TUTOR_API_URL}/api/catalog/stats/`);
        console.log('Stats response status:', statsResponse.status);
        
        if (statsResponse.ok) {
          const statsData = await statsResponse.json();
          console.log('Stats data received:', statsData);
          setTutorStats(statsData);
        } else {
          console.error('Stats fetch failed:', statsResponse.status, statsResponse.statusText);
        }

        // Fetch featured tutors (top-rated)
        const tutorsResponse = await fetch(`${TUTOR_API_URL}/api/catalog/tutors/`);
        console.log('Tutors response status:', tutorsResponse.status);
        
        if (tutorsResponse.ok) {
          const tutorsData = await tutorsResponse.json();
          console.log('Tutors data received:', tutorsData);
          
          // Separate rated and unrated tutors
          const ratedTutors = tutorsData.filter((t: Tutor) => parseFloat(t.avg_rating) > 0);
          const unratedTutors = tutorsData.filter((t: Tutor) => parseFloat(t.avg_rating) === 0);
          
          // Sort rated tutors by rating descending
          const sortedRatedTutors = ratedTutors.sort((a: Tutor, b: Tutor) => 
            parseFloat(b.avg_rating) - parseFloat(a.avg_rating)
          );
          
          // Shuffle unrated tutors randomly
          const shuffledUnratedTutors = [...unratedTutors].sort(() => Math.random() - 0.5);
          
          // Take up to 4: rated first, then random unrated to fill
          const featuredSelection = [
            ...sortedRatedTutors,
            ...shuffledUnratedTutors
          ].slice(0, 4);
          
          setFeaturedTutors(featuredSelection);
        } else {
          console.error('Tutors fetch failed:', tutorsResponse.status, tutorsResponse.statusText);
        }
      } catch (error) {
        console.error("Error fetching tutor data:", error);
        // Keep default empty state
      } finally {
        setIsLoading(false);
      }
    };

    fetchTutorData();
  }, []);

  // Redirect to tutor app login
  const handleBookSession = () => {
    window.open(TUTOR_APP_URL, "_blank");
  };

  // Calculate average rating from tutors
  const calculateAverageRating = () => {
    if (featuredTutors.length === 0) return "N/A";
    const ratings = featuredTutors.map(t => parseFloat(t.avg_rating));
    const validRatings = ratings.filter(r => r > 0);
    if (validRatings.length === 0) return "N/A";
    const avg = validRatings.reduce((sum, r) => sum + r, 0) / validRatings.length;
    return `${avg.toFixed(1)}/5`;
  };

  // Display stats with real or fallback data
  const displayStats = tutorStats ? [
    { value: `${tutorStats.tutors}+`, label: "Active Tutors" },
    { value: `${tutorStats.sessions}+`, label: "Sessions Completed" },
    { value: calculateAverageRating(), label: "Average Rating" },
    { value: tutorStats.subjects ? `${tutorStats.subjects}+` : "N/A", label: "Subjects Available" },
  ] : stats;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 mb-1">Tutor Services</h1>
        <p className="text-sm text-slate-500">Get personalized academic support from qualified tutors</p>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/40 backdrop-blur-sm border border-white/[0.06] p-8">
        <div className="absolute morph-blob w-[400px] h-[300px] -top-[20%] -right-[5%] bg-gradient-to-br from-cyan-500/[0.06] via-blue-500/[0.04] to-transparent blur-[120px]" style={{ animationDelay: '0s' }} />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="flex-1">
              <h2 className="text-2xl font-bold font-display text-slate-100 mb-4">
                Boost Your Academic Performance
              </h2>
              <p className="text-slate-400 mb-6 max-w-xl">
                Connect with expert tutors who can help you master challenging concepts, 
                prepare for exams, and achieve your academic goals.
              </p>
              <div className="flex flex-wrap gap-3">
                <button 
                  onClick={handleBookSession}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium flex items-center gap-2 hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all"
                >
                  Book a Session
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button 
                  onClick={handleBookSession}
                  className="px-5 py-2.5 rounded-xl border border-white/[0.08] text-slate-300 text-sm font-medium hover:bg-white/[0.04] transition-all"
                >
                  Browse Tutors
                </button>
              </div>
            </div>
            <div className="hidden lg:block">
              <div className="relative">
                <div className="w-40 h-40 rounded-2xl bg-gradient-to-br from-cyan-400/15 to-blue-500/15 flex items-center justify-center border border-cyan-500/15">
                  <Users className="w-20 h-20 text-cyan-400/40" />
                </div>
                <div className="absolute -top-3 -right-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/15">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {displayStats.map((stat, index) => (
          <div key={index} className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-5 text-center">
            <p className="text-2xl font-display font-bold gradient-text">{stat.value}</p>
            <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Features */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((feature, index) => (
          <div key={index} className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-5 hover:border-cyan-500/15 transition-all duration-300">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-400/10 to-blue-500/10 w-fit mb-3">
              <feature.icon className="w-5 h-5 text-cyan-400" />
            </div>
            <h3 className="font-semibold text-sm text-slate-200 mb-1.5">{feature.title}</h3>
            <p className="text-xs text-slate-500">{feature.description}</p>
          </div>
        ))}
      </div>

      {/* Featured Tutors */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 rounded-full bg-gradient-to-b from-amber-400 to-orange-500" />
            <Star className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold font-display text-slate-100">Featured Tutors</h3>
          </div>
          <button onClick={handleBookSession} className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors flex items-center gap-1">
            View All <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="px-6 pb-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
          ) : featuredTutors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {featuredTutors.map((tutor) => (
                <div 
                  key={tutor.id}
                  className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-cyan-500/15 hover:bg-white/[0.03] transition-all duration-300 cursor-pointer"
                  onClick={handleBookSession}
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 flex items-center justify-center text-cyan-400 font-bold text-sm shrink-0">
                    {tutor.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-sm text-slate-200">{tutor.name}</h4>
                        <p className="text-xs text-slate-500">{tutor.email}</p>
                      </div>
                      <div className="flex items-center gap-1 text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span className="text-xs font-medium">{parseFloat(tutor.avg_rating).toFixed(1)}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{tutor.bio}</p>
                    <span className="text-[10px] text-slate-600 mt-1.5 block">{tutor.experience_years} years experience</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-slate-700 mx-auto mb-3" />
              <p className="text-sm text-slate-500">
                No featured tutors available. Visit the tutor app to see all tutors.
              </p>
              <button onClick={handleBookSession} className="mt-3 px-4 py-2 rounded-xl border border-white/[0.08] text-slate-300 text-sm hover:bg-white/[0.04] transition-all">
                Go to Tutor App
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-slate-900/40 backdrop-blur-sm border border-cyan-500/15 rounded-2xl p-8 text-center">
        <h3 className="text-xl font-bold font-display text-slate-100 mb-3">
          Ready to Excel in Your Studies?
        </h3>
        <p className="text-sm text-slate-500 mb-6 max-w-xl mx-auto">
          Book your first tutoring session today and experience personalized learning 
          that adapts to your needs and learning style.
        </p>
        <button 
          onClick={handleBookSession}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-medium flex items-center gap-2 mx-auto hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all"
        >
          Schedule Your Session
          <Calendar className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default TutorServices;