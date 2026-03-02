import { User, Mail, Phone, MapPin, Building, GraduationCap, Calendar, Edit2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";

interface StudentData {
  name: string;
  studentId: string;
  email: string;
  major: string;
  school: string;
  admittedTerm: string;
  levelStanding: string;
  nationality: string;
  gpa: string;
  creditsEarned: number;
  creditsRequired: number;
  profilePicture: string | null;
}

const Profile = () => {
  const [studentInfo, setStudentInfo] = useState<StudentData>({
    name: "",
    studentId: "",
    email: "",
    major: "",
    school: "",
    admittedTerm: "",
    levelStanding: "",
    nationality: "",
    gpa: "0.00",
    creditsEarned: 0,
    creditsRequired: 127,
    profilePicture: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [predictedGraduation, setPredictedGraduation] = useState<string>("To be determined");
  const [advisorName, setAdvisorName] = useState<string>("Not assigned");
  const [hasTranscript, setHasTranscript] = useState(false);

  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        const token = localStorage.getItem("access_token");
        const userType = localStorage.getItem("user_type") || "student";
        
        if (!token) {
          setIsLoading(false);
          return;
        }

        // Fetch user data (for email and profile picture)
        const userResponse = await fetch("http://localhost:8000/api/auth/me/", {
          headers: { Authorization: `Bearer ${token}` },
        });

        let userData = null;
        if (userResponse.ok) {
          userData = await userResponse.json();
        }

        // Fetch assigned advisor name (for students)
        if (userType === 'student') {
          const advisorResponse = await fetch("http://localhost:8000/api/auth/my-advisor/", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (advisorResponse.ok) {
            const advisorData = await advisorResponse.json();
            if (advisorData.advisor_name) setAdvisorName(advisorData.advisor_name);
          }
        }

        // If advisor, use basic user data instead of transcript
        if (userType === 'advisor') {
          setStudentInfo({
            name: `${userData?.first_name || ""} ${userData?.last_name || ""}`.trim() || "Advisor",
            studentId: "N/A",
            email: userData?.email || "N/A",
            major: "Advisor",
            school: "AURAK",
            admittedTerm: "Faculty",
            levelStanding: "Advisor",
            nationality: "Not specified",
            gpa: "N/A",
            creditsEarned: 0,
            creditsRequired: 0,
            profilePicture: userData?.profile_picture || null,
          });
          setIsLoading(false);
          return;
        }

        // For students, fetch transcript data
        const transcriptResponse = await fetch("http://localhost:8000/api/transcript/json/", {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch GPA data
        const gpaResponse = await fetch("http://localhost:8000/api/transcript/gpa-data/", {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch graduation prediction
        const graduationResponse = await fetch("http://localhost:8000/api/graduation/semester-timeline/", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (transcriptResponse.ok) {
          const transcriptData = await transcriptResponse.json();
          const gpaData = gpaResponse.ok ? await gpaResponse.json() : null;
          const graduationData = graduationResponse.ok ? await graduationResponse.json() : null;

          const meta = transcriptData.meta || {};
          const stats = transcriptData.stats || {};

          // Extract program name (last two words for major)
          const programWords = (meta.program || "").trim().split(' ');
          const major = programWords.length >= 2 
            ? programWords.slice(-2).join(' ')
            : meta.program || "Not specified";

          setStudentInfo({
            name: meta.name || "Student",
            studentId: meta.student_id || "N/A",
            email: userData?.email || "N/A",
            major: major,
            school: meta.school || "Not specified",
            admittedTerm: meta.admitted || "Not specified",
            levelStanding: meta.level_standing || "Not specified",
            nationality: meta.nationality || "Not specified",
            gpa: gpaData?.current_cgpa?.toFixed(2) || "0.00",
            creditsEarned: stats.credits_earned || 0,
            creditsRequired: 127,
            profilePicture: userData?.profile_picture || null,
          });

          // Set predicted graduation from API
          if (graduationData?.graduation_prediction?.predicted_graduation) {
            setPredictedGraduation(graduationData.graduation_prediction.predicted_graduation);
          }
          setHasTranscript(true);
        } else if (userData) {
          // No transcript yet — show data from registration
          const yearLabels: Record<number, string> = { 1: 'Freshman', 2: 'Sophomore', 3: 'Junior', 4: 'Senior' };
          const yearOfStudy: number = userData.year_of_study || 0;
          setStudentInfo({
            name: `${userData.first_name || ""} ${userData.last_name || ""}`.trim() || "Student",
            studentId: userData.student_id || "N/A",
            email: userData.email || "N/A",
            major: userData.program?.name || "Not specified",
            school: "American University of Ras Al Khaimah",
            admittedTerm: userData.admitted_term || "Not specified",
            levelStanding: yearLabels[yearOfStudy] || "Not specified",
            nationality: "Not specified",
            gpa: "0.00",
            creditsEarned: 0,
            creditsRequired: 127,
            profilePicture: userData.profile_picture || null,
          });
        }
      } catch (error) {
        console.error("Error fetching student data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudentData();
  }, []);

  // Generate initials from name
  const getInitials = (name: string) => {
    const nameParts = name.trim().split(' ');
    return nameParts
      .map((part) => part.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('');
  };

  // Handle profile picture upload
  const handleProfilePictureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    setIsUploading(true);

    try {
      const token = localStorage.getItem("access_token");
      if (!token) return;

      const formData = new FormData();
      formData.append('profile_picture', file);

      const response = await fetch("http://localhost:8000/api/auth/upload-profile-picture/", {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setStudentInfo(prev => ({
          ...prev,
          profilePicture: data.user.profile_picture,
        }));
      } else {
        alert('Failed to upload profile picture');
      }
    } catch (error) {
      console.error("Error uploading profile picture:", error);
      alert('Error uploading profile picture');
    } finally {
      setIsUploading(false);
    }
  };

  // Calculate expected graduation - simplified
  const calculateExpectedGraduation = (admittedTerm: string, creditsEarned: number, creditsRequired: number) => {
    if (!admittedTerm || admittedTerm === "Not specified") return "To be determined";
    
    // Parse admitted term (e.g., "Fall 2022")
    const match = admittedTerm.match(/(Fall|Spring|Summer)\s+(\d{4})/i);
    if (!match) return "To be determined";
    
    const semester = match[1];
    const year = parseInt(match[2]);
    
    // Calculate remaining semesters needed (assuming 15 credits per semester)
    const remainingCredits = Math.max(0, creditsRequired - creditsEarned);
    const remainingSemesters = Math.ceil(remainingCredits / 15);
    
    // If already completed all credits
    if (remainingSemesters === 0) {
      return `${semester} ${year}`;
    }
    
    // Add remaining semesters to admission year (2 semesters per year)
    const additionalYears = Math.floor(remainingSemesters / 2);
    const oddSemester = remainingSemesters % 2;
    
    let gradYear = year + additionalYears;
    let gradSemester = semester;
    
    // Adjust for odd number of semesters
    if (oddSemester === 1) {
      if (semester === "Fall") {
        gradYear += 1;
        gradSemester = "Spring";
      } else {
        gradSemester = "Fall";
      }
    } else if (oddSemester === 0) {
      if (semester === "Fall") {
        gradSemester = "Fall";
      } else {
        gradYear += 1;
        gradSemester = "Spring";
      }
    }
    
    return `${gradSemester} ${gradYear} (Estimated)`;
  };

  // Use API data for expected graduation if available, fall back to calculation
  const expectedGraduation = predictedGraduation !== "To be determined" 
    ? predictedGraduation 
    : calculateExpectedGraduation(
        studentInfo.admittedTerm,
        studentInfo.creditsEarned,
        studentInfo.creditsRequired
      );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">My Profile</h1>
        <p className="text-muted-foreground">Manage your personal and academic information</p>
      </div>

      {/* Profile Card */}
      <Card className="glass-card border-border/50 mb-6">
        <CardContent className="p-8">
          <div className="flex flex-col md:flex-row items-start gap-8">
            {/* Avatar */}
            <div className="relative">
              <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center border-2 border-primary/20 overflow-hidden">
                {studentInfo.profilePicture ? (
                  <img 
                    src={`http://localhost:8000${studentInfo.profilePicture}`}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-display font-bold text-primary">
                    {getInitials(studentInfo.name)}
                  </span>
                )}
              </div>
              <input
                type="file"
                id="profile-picture-upload"
                accept="image/*"
                onChange={handleProfilePictureUpload}
                className="hidden"
              />
              <label
                htmlFor="profile-picture-upload"
                className="absolute -bottom-2 -right-2 p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Edit2 className="w-4 h-4" />
                )}
              </label>
            </div>

            {/* Basic Info */}
            <div className="flex-1">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-display font-bold text-foreground">{studentInfo.name}</h2>
                  <p className="text-muted-foreground">{studentInfo.studentId}</p>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-year-1/20 text-year-1 text-sm font-medium">
                  {studentInfo.levelStanding}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-secondary">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="text-sm text-foreground">{studentInfo.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-secondary">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Nationality</p>
                    <p className="text-sm text-foreground">{studentInfo.nationality}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-primary" />
              Academic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground shrink-0">Major</span>
              <span className="text-foreground font-medium text-right ml-4 max-w-[55%]">{studentInfo.major}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">School</span>
              <span className="text-foreground font-medium text-right text-sm">{studentInfo.school}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Current GPA</span>
              <span className="text-foreground font-medium">{studentInfo.gpa}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-muted-foreground">Academic Advisor</span>
              <span className="text-foreground font-medium">{advisorName}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Enrollment Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Enrollment Date</span>
              <span className="text-foreground font-medium">{studentInfo.admittedTerm}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Expected Graduation</span>
              <span className="text-foreground font-medium">
                {hasTranscript ? expectedGraduation : "Upload transcript"}
              </span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Class Standing</span>
              <span className="text-foreground font-medium">{studentInfo.levelStanding}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-muted-foreground">Credits Completed</span>
              <span className="text-foreground font-medium">
                {studentInfo.creditsEarned} / {studentInfo.creditsRequired}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Contact Information */}
      <Card className="mt-6 glass-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-display flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" />
            Institution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-secondary">
                <Building className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-foreground">{studentInfo.school}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Profile;
