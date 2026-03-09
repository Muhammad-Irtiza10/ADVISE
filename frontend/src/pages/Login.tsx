import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GraduationCap, BookOpen, Users, MessageCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import RegisterModal from "@/components/RegisterModal";
import { toast } from "sonner";

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      toast.error("Missing Credentials", {
        description: "Please enter both email and password."
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:8000/api/auth/login/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Store JWT tokens
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('user_id', data.user.id.toString());
        localStorage.setItem('user_type', data.user.user_type || 'student');
        localStorage.setItem('is_advisor', data.user.is_advisor ? 'true' : 'false');
        
        toast.success("Login Successful!", {
          description: `Welcome back, ${data.user.first_name}!`
        });
        
        // Navigate based on user type
        setTimeout(() => {
          if (data.user.user_type === 'manager') {
            navigate("/manager/dashboard");
          } else {
            navigate("/dashboard");
          }
        }, 500);
      } else {
        const error = await response.json();
        
        if (response.status === 401) {
          toast.error("Invalid Credentials", {
            description: "The email or password you entered is incorrect."
          });
        } else if (response.status === 403) {
          toast.error("Email Not Verified", {
            description: error.message || "Please verify your email before logging in."
          });
        } else {
          toast.error("Login Failed", {
            description: error.message || "Unable to log in. Please try again."
          });
        }
      }
    } catch (error) {
      console.error("Login error:", error);
      toast.error("Connection Error", {
        description: "Unable to connect to the server. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: BookOpen, title: "Course Planning", desc: "Visual flow diagrams for your academic journey" },
    { icon: Users, title: "Tutor Connect", desc: "Book sessions with qualified tutors" },
    { icon: MessageCircle, title: "AI Assistant", desc: "Get instant answers to your questions" },
  ];

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, hsl(262 83% 20% / 0.25), hsl(240 15% 8% / 0.98) 70%, hsl(174 76% 15% / 0.15))" }} />
        <div className="absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl" style={{ background: "hsl(262 83% 68% / 0.12)" }} />
        <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full blur-3xl" style={{ background: "hsl(174 76% 46% / 0.08)" }} />
        <div className="absolute top-1/3 left-1/4 w-48 h-48 rounded-full blur-2xl" style={{ background: "hsl(316 72% 62% / 0.06)" }} />
        
        <div className="relative z-10 flex flex-col justify-center px-16 py-12">
          <div className="flex items-center gap-3 mb-12">
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/30 shadow-[0_0_24px_hsl(262_83%_68%/0.3)]">
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
            <span className="text-3xl font-display font-bold gradient-text">ADVISE</span>
          </div>

          <h1 className="text-5xl font-display font-bold text-foreground leading-tight mb-6">
            Your Academic
            <span className="block gradient-text">Success Partner</span>
          </h1>
          
          <p className="text-lg text-muted-foreground mb-12 max-w-md">
            Navigate your university journey with confidence. Plan courses, track progress, and get personalized guidance.
          </p>

          <div className="space-y-6">
            {features.map((feature, index) => (
              <div 
                key={index} 
                className="flex items-start gap-4 animate-slide-in"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-accent/10 border border-primary/20">
                  <feature.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/30 shadow-[0_0_20px_hsl(262_83%_68%/0.25)]">
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
            <span className="text-2xl font-display font-bold gradient-text">ADVISE</span>
          </div>

          <div className="glass-card p-8">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-display font-bold text-foreground mb-2">Welcome Back</h2>
              <p className="text-muted-foreground">Sign in to continue your academic journey</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground">University Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="student@aurak.ac.ae"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 bg-secondary/50 border-border focus:border-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 bg-secondary/50 border-border focus:border-primary pr-12"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded border-border" />
                  <span className="text-muted-foreground">Remember me</span>
                </label>
                <a href="#" className="text-primary hover:underline">Forgot password?</a>
              </div>

              <Button type="submit" variant="gradient" size="lg" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-muted-foreground text-sm">
                Don't have an account?{" "}
                <button 
                  onClick={() => setShowRegisterModal(true)}
                  className="text-primary hover:underline font-medium"
                >
                  Register here
                </button>
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            By signing in, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>

      <RegisterModal 
        open={showRegisterModal} 
        onOpenChange={setShowRegisterModal}
        onSuccess={() => {
          // After successful registration, user can now login
          toast.success("Registration Successful!", {
            description: "Please login with your credentials."
          });
        }}
      />
    </div>
  );
};

export default Login;