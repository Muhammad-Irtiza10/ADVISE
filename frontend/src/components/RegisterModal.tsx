import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Eye, EyeOff, Mail, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface RegisterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const RegisterModal = ({ open, onOpenChange, onSuccess }: RegisterModalProps) => {
  const [step, setStep] = useState<'register' | 'verify'>('register');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [userType, setUserType] = useState<'student' | 'advisor'>('student');

  // Form data
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    studentId: "",
    password: "",
    confirmPassword: "",
    program: "",
    yearOfStudy: "",
    enrolledSemester: "",   // "Fall" or "Spring"
    enrolledYear: "",        // e.g. "2025"
    // Advisor-specific fields
    department: "",
    officeLocation: "",
    bio: "",
    assignedMajors: [] as string[],
  });

  const [otp, setOtp] = useState("");
  const [programs, setPrograms] = useState([
    { id: "CS", name: "Computer Science" },
    { id: "CE", name: "Computer Engineering" },
    { id: "SE", name: "Software Engineering" },
  ]);

  // Reset form when modal closes
  useEffect(() => {
    if (!open) {
      // Reset all state when modal is closed
      setStep('register');
      setUserType('student');
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        studentId: "",
        password: "",
        confirmPassword: "",
        program: "",
        yearOfStudy: "",
        enrolledSemester: "",
        enrolledYear: "",
        department: "",
        officeLocation: "",
        bio: "",
        assignedMajors: [],
      });
      setOtp("");
      setLoading(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [open]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords don't match!", {
        description: "Please make sure both passwords are identical."
      });
      return;
    }

    // Validate AURAK email domain
    if (!formData.email.endsWith('@aurak.ac.ae')) {
      toast.error("Invalid Email Domain", {
        description: "Please use your AURAK university email (@aurak.ac.ae)"
      });
      return;
    }

    setLoading(true);
    
    try {
      // Prepare registration data based on user type
      const registrationData: any = {
        email: formData.email,
        password: formData.password,
        first_name: formData.firstName,
        last_name: formData.lastName,
        user_type: userType,
      };

      if (userType === 'student') {
        registrationData.student_id = formData.studentId;
        registrationData.program = formData.program;
        registrationData.year_of_study = parseInt(formData.yearOfStudy);
        if (formData.enrolledSemester && formData.enrolledYear) {
          registrationData.admitted_term = `${formData.enrolledSemester} ${formData.enrolledYear}`;
        }
      } else {
        // Advisor-specific fields
        registrationData.department = formData.department;
        registrationData.office_location = formData.officeLocation || 'K-136, Building K';
        registrationData.bio = formData.bio;
        registrationData.assigned_majors = formData.assignedMajors;
      }

      // Call backend API to register
      const response = await fetch('http://localhost:8000/api/auth/register/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registrationData),
      });

      if (response.ok) {
        toast.success("Verification Code Sent!", {
          description: "Please check your email for the verification code."
        });
        setStep('verify');
      } else {
        const error = await response.json();
        console.error("Backend error:", error);
        // Display detailed error message
        if (error.message) {
          toast.error("Registration Failed", {
            description: error.message
          });
        } else if (typeof error === 'object') {
          // Handle field-specific errors
          const errorMessages = Object.entries(error)
            .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
            .join(', ');
          toast.error("Registration Failed", {
            description: errorMessages
          });
        } else {
          toast.error("Registration Failed", {
            description: "Please try again."
          });
        }
      }
    } catch (error) {
      console.error("Registration error:", error);
      toast.error("Connection Error", {
        description: error instanceof Error ? error.message : 'Network error. Is the backend server running?'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // TODO: Call backend API to verify OTP
      const response = await fetch('http://localhost:8000/api/auth/verify-otp/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          otp: otp,
        }),
      });

      if (response.ok) {
        toast.success("Account Verified Successfully!", {
          description: "You can now log in to your account."
        });
        
        // Close modal (useEffect will handle form reset)
        onOpenChange(false);
        onSuccess();
      } else {
        const error = await response.json();
        toast.error("Verification Failed", {
          description: error.message || "Invalid OTP. Please try again."
        });
      }
    } catch (error) {
      console.error("OTP verification error:", error);
      toast.error("Verification Failed", {
        description: "Failed to verify OTP. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display">
            {step === 'register' ? 'Create Your Account' : 'Verify Email'}
          </DialogTitle>
          <DialogDescription>
            {step === 'register' 
              ? 'Enter your details to register for ADVISE' 
              : `We've sent a verification code to ${formData.email}`}
          </DialogDescription>
        </DialogHeader>

        {step === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-4 mt-4">
            {/* User Type Selection */}
            <div className="space-y-2">
              <Label>I am registering as</Label>
              <Select value={userType} onValueChange={(value: 'student' | 'advisor') => setUserType(value)}>
                <SelectTrigger className="bg-secondary/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="advisor">Advisor</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {userType === 'advisor' 
                  ? "Register as an advisor to provide academic advising and manage appointments with students."
                  : "Register as a student to book advisor appointments and manage your academic schedule."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  required
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="bg-secondary/50"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  required
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  className="bg-secondary/50"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">University Email</Label>
              <Input
                id="email"
                type="email"
                required
                placeholder={userType === 'advisor' ? "advisor@aurak.ac.ae" : "student@aurak.ac.ae"}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="bg-secondary/50"
              />
            </div>

            {/* Student-specific fields */}
            {userType === 'student' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="studentId">Student ID</Label>
                  <Input
                    id="studentId"
                    required
                    placeholder="20XX00XXXX"
                    value={formData.studentId}
                    onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                    className="bg-secondary/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="program">Program</Label>
                    <Select value={formData.program} onValueChange={(value) => setFormData({ ...formData, program: value })}>
                      <SelectTrigger className="bg-secondary/50">
                        <SelectValue placeholder="Select program" />
                      </SelectTrigger>
                      <SelectContent>
                        {programs.map((prog) => (
                          <SelectItem key={prog.id} value={prog.id}>
                            {prog.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="yearOfStudy">Year of Study</Label>
                    <Select value={formData.yearOfStudy} onValueChange={(value) => setFormData({ ...formData, yearOfStudy: value })}>
                      <SelectTrigger className="bg-secondary/50">
                        <SelectValue placeholder="Select year" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Year 1</SelectItem>
                        <SelectItem value="2">Year 2</SelectItem>
                        <SelectItem value="3">Year 3</SelectItem>
                        <SelectItem value="4">Year 4</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="enrolledSemester">Start Semester</Label>
                    <Select value={formData.enrolledSemester} onValueChange={(value) => setFormData({ ...formData, enrolledSemester: value })}>
                      <SelectTrigger className="bg-secondary/50">
                        <SelectValue placeholder="Fall / Spring" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Fall">Fall</SelectItem>
                        <SelectItem value="Spring">Spring</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="enrolledYear">Enrollment Year</Label>
                    <Select value={formData.enrolledYear} onValueChange={(value) => setFormData({ ...formData, enrolledYear: value })}>
                      <SelectTrigger className="bg-secondary/50">
                        <SelectValue placeholder="e.g. 2025" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 10 }, (_, i) => 2020 + i).map(y => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}

            {/* Advisor-specific fields */}
            {userType === 'advisor' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    required
                    placeholder="e.g., Computer Science & Engineering"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="bg-secondary/50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="officeLocation">Office Location</Label>
                  <Input
                    id="officeLocation"
                    placeholder="e.g., K-136, Building K"
                    value={formData.officeLocation}
                    onChange={(e) => setFormData({ ...formData, officeLocation: e.target.value })}
                    className="bg-secondary/50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assignedMajors">Assigned Majors</Label>
                  <Select 
                    value={formData.assignedMajors.join(',')} 
                    onValueChange={(value) => {
                      const majors = value.split(',').filter(m => m);
                      setFormData({ ...formData, assignedMajors: majors });
                    }}
                  >
                    <SelectTrigger className="bg-secondary/50">
                      <SelectValue placeholder="Select majors you advise" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Computer Science">Computer Science</SelectItem>
                      <SelectItem value="Computer Engineering">Computer Engineering</SelectItem>
                      <SelectItem value="Software Engineering">Software Engineering</SelectItem>
                      <SelectItem value="Electrical Engineering">Electrical Engineering</SelectItem>
                      <SelectItem value="Civil Engineering">Civil Engineering</SelectItem>
                      <SelectItem value="Architecture">Architecture</SelectItem>
                    </SelectContent>
                  </Select>
                  {formData.assignedMajors.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Selected: {formData.assignedMajors.join(', ')}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bio">Bio (Optional)</Label>
                  <Input
                    id="bio"
                    placeholder="Brief description about yourself"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    className="bg-secondary/50"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Create a strong password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="bg-secondary/50 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  placeholder="Re-enter your password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="bg-secondary/50 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="gradient" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating {userType === 'advisor' ? 'Advisor' : 'Student'} Account...
                </>
              ) : (
                <>
                  <Mail className="w-5 h-5" />
                  Register as {userType === 'advisor' ? 'Advisor' : 'Student'}
                </>
              )}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOTP} className="space-y-4 mt-4">
            <div className="text-center py-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
                <Mail className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Please check your email and enter the 6-digit code we sent you.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="otp">Verification Code</Label>
              <Input
                id="otp"
                type="text"
                required
                placeholder="Enter 6-digit code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="bg-secondary/50 text-center text-2xl tracking-widest"
              />
            </div>

            <Button type="submit" variant="gradient" className="w-full" disabled={loading || otp.length !== 6}>
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Verifying...
                </>
              ) : (
                'Verify & Complete Registration'
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => setStep('register')}
            >
              Back to Registration
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RegisterModal;
