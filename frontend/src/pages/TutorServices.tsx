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
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Tutor Services</h1>
        <p className="text-muted-foreground">Get personalized academic support from qualified tutors</p>
      </div>

      {/* Hero Banner */}
      <Card className="glass-card border-primary/30 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent mb-8 overflow-hidden">
        <CardContent className="p-8 relative">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
          <div className="relative z-10">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="flex-1">
                <h2 className="text-3xl font-display font-bold text-foreground mb-4">
                  Boost Your Academic Performance
                </h2>
                <p className="text-lg text-muted-foreground mb-6 max-w-xl">
                  Connect with expert tutors who can help you master challenging concepts, 
                  prepare for exams, and achieve your academic goals.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button 
                    variant="gradient" 
                    size="lg"
                    onClick={handleBookSession}
                    className="gap-2"
                  >
                    Book a Session
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                  <Button variant="outline" size="lg" onClick={handleBookSession}>
                    Browse Tutors
                  </Button>
                </div>
              </div>
              <div className="hidden lg:block">
                <div className="relative">
                  <div className="w-48 h-48 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center border border-primary/20">
                    <Users className="w-24 h-24 text-primary/60" />
                  </div>
                  <div className="absolute -top-4 -right-4 p-3 rounded-xl bg-status-completed/20 border border-status-completed/30">
                    <CheckCircle2 className="w-6 h-6 text-status-completed" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {displayStats.map((stat, index) => (
          <Card key={index} className="glass-card border-border/50 text-center">
            <CardContent className="p-6">
              <p className="text-3xl font-display font-bold gradient-text">{stat.value}</p>
              <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Features */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {features.map((feature, index) => (
          <Card key={index} className="glass-card border-border/50 hover:border-primary/30 transition-colors">
            <CardContent className="p-6">
              <div className="p-3 rounded-xl bg-primary/10 w-fit mb-4">
                <feature.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Featured Tutors */}
      <Card className="glass-card border-border/50 mb-8">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <Star className="w-5 h-5 text-year-2" />
              Featured Tutors
            </CardTitle>
            <Button variant="ghost" size="sm" className="text-primary" onClick={handleBookSession}>
              View All
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : featuredTutors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {featuredTutors.map((tutor) => (
                <div 
                  key={tutor.id}
                  className="flex items-start gap-4 p-4 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-all hover:scale-[1.02] cursor-pointer"
                  onClick={handleBookSession}
                >
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                    {tutor.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-foreground">{tutor.name}</h4>
                        <p className="text-sm text-muted-foreground">{tutor.email}</p>
                      </div>
                      <div className="flex items-center gap-1 text-year-2">
                        <Star className="w-4 h-4 fill-current" />
                        <span className="text-sm font-medium">{parseFloat(tutor.avg_rating).toFixed(1)}</span>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{tutor.bio}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                      <span>{tutor.experience_years} years experience</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                No featured tutors available. Visit the tutor app to see all tutors.
              </p>
              <Button variant="outline" className="mt-4" onClick={handleBookSession}>
                Go to Tutor App
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CTA Section */}
      <Card className="glass-card border-year-2/30 bg-gradient-to-r from-year-2/10 to-transparent">
        <CardContent className="p-8 text-center">
          <h3 className="text-2xl font-display font-bold text-foreground mb-3">
            Ready to Excel in Your Studies?
          </h3>
          <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
            Book your first tutoring session today and experience personalized learning 
            that adapts to your needs and learning style.
          </p>
          <Button 
            variant="gradient" 
            size="xl"
            onClick={handleBookSession}
            className="gap-2"
          >
            Schedule Your Session
            <Calendar className="w-5 h-5" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default TutorServices;