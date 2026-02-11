import { User, Mail, Phone, MapPin, Building, GraduationCap, Calendar, Edit2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const studentInfo = {
  name: "John Doe",
  studentId: "STU-2021-45678",
  email: "john.doe@university.edu",
  phone: "+1 (555) 123-4567",
  address: "123 University Ave, Campus City, ST 12345",
  major: "Computer Engineering",
  minor: "Mathematics",
  advisor: "Dr. Sarah Johnson",
  enrollmentDate: "Fall 2021",
  expectedGraduation: "Spring 2025",
  standing: "Senior",
  gpa: "3.45",
};

const Profile = () => {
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
              <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center border-2 border-primary/20">
                <span className="text-4xl font-display font-bold text-primary">JD</span>
              </div>
              <button className="absolute -bottom-2 -right-2 p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                <Edit2 className="w-4 h-4" />
              </button>
            </div>

            {/* Basic Info */}
            <div className="flex-1">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-display font-bold text-foreground">{studentInfo.name}</h2>
                  <p className="text-muted-foreground">{studentInfo.studentId}</p>
                </div>
                <span className="px-4 py-1.5 rounded-full bg-year-1/20 text-year-1 text-sm font-medium">
                  {studentInfo.standing}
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
                    <Phone className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Phone</p>
                    <p className="text-sm text-foreground">{studentInfo.phone}</p>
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
              <span className="text-muted-foreground">Major</span>
              <span className="text-foreground font-medium">{studentInfo.major}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Minor</span>
              <span className="text-foreground font-medium">{studentInfo.minor}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Current GPA</span>
              <span className="text-foreground font-medium">{studentInfo.gpa}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-muted-foreground">Academic Advisor</span>
              <span className="text-foreground font-medium">{studentInfo.advisor}</span>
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
              <span className="text-foreground font-medium">{studentInfo.enrollmentDate}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Expected Graduation</span>
              <span className="text-foreground font-medium">{studentInfo.expectedGraduation}</span>
            </div>
            <div className="flex justify-between py-3 border-b border-border/50">
              <span className="text-muted-foreground">Class Standing</span>
              <span className="text-foreground font-medium">{studentInfo.standing}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-muted-foreground">Credits Completed</span>
              <span className="text-foreground font-medium">126 / 160</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Address */}
      <Card className="mt-6 glass-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-display flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            Contact Address
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-secondary">
                <Building className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-foreground">{studentInfo.address}</p>
            </div>
            <Button variant="outline" size="sm">
              <Edit2 className="w-4 h-4 mr-2" />
              Edit
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Profile;
