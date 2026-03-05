import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  ClipboardList, 
  Calendar as CalendarIcon, 
  Clock, 
  Settings, 
  User, 
  MapPin,
  FileText,
  Check,
  X,
  Upload,
  AlertCircle,
  CheckCircle,
  XCircle,
  UserPlus,
  Home,
  Plane,
  Plus,
  Download
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

// Types
interface Appointment {
  id: number;
  student_name: string;
  student_email: string;
  student_id_number: string;
  date: string;
  time: string;
  duration: number;
  status: string;
  reason: string;
  location: string;
  meeting_notes?: string;
  rejection_reason?: string;
  created_at: string;
}

interface Stats {
  pending: number;
  today: number;
  thisWeek: number;
}

const BookingManagement = () => {
  const { toast } = useToast();
  const [stats, setStats] = useState<Stats>({ pending: 0, today: 0, thisWeek: 0 });
  const [pendingAppointments, setPendingAppointments] = useState<Appointment[]>([]);
  const [confirmedAppointments, setConfirmedAppointments] = useState<Appointment[]>([]);
  const [pastAppointments, setPastAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showAbsentDialog, setShowAbsentDialog] = useState(false);
  
  const [rejectionReason, setRejectionReason] = useState("");
  const [meetingNotes, setMeetingNotes] = useState("");
  const [notesFile, setNotesFile] = useState<File | null>(null);
  
  // Additional dialogs
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  
  // Book for Student state
  const [bookStudentName, setBookStudentName] = useState("");
  const [bookStudentEmail, setBookStudentEmail] = useState("");
  const [bookStudentId, setBookStudentId] = useState("");
  const [bookDate, setBookDate] = useState("");
  const [bookTime, setBookTime] = useState("");
  const [bookDuration, setBookDuration] = useState("30");
  const [bookLocation, setBookLocation] = useState("online");
  const [bookReason, setBookReason] = useState("");
  const [additionalEmails, setAdditionalEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  
  // Working Hours state
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("16:00");
  const [hoursLocked, setHoursLocked] = useState(false);
  
  // Leave Management state
  const [leaveStartDate, setLeaveStartDate] = useState("");
  const [leaveEndDate, setLeaveEndDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [substituteAdvisorId, setSubstituteAdvisorId] = useState<number | null>(null);
  const [leaveProof, setLeaveProof] = useState<File | null>(null);
  const [leaves, setLeaves] = useState<any[]>([]);

  const API_BASE = "http://localhost:8000/api";

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${API_BASE}/advising/appointments/advisor/`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Separate appointments by status
        const todayDate = new Date().toISOString().split('T')[0];
        const pending = data.filter((apt: Appointment) => 
          (apt.status === 'pending' || apt.status === 'reschedule_pending') && apt.date >= todayDate
        );
        const confirmed = data.filter((apt: Appointment) => 
          apt.status === 'confirmed'
        );
        const past = data.filter((apt: Appointment) => 
          ['completed', 'cancelled', 'absent', 'rejected'].includes(apt.status)
        );
        
        setPendingAppointments(pending);
        setConfirmedAppointments(confirmed);
        setPastAppointments(past);
        
        // Calculate stats
        const today = new Date().toISOString().split('T')[0];
        const todayAppts = confirmed.filter((apt: Appointment) => apt.date === today);
        
        const currentWeek = getWeekNumber(new Date());
        const thisWeekAppts = confirmed.filter((apt: Appointment) => {
          const aptDate = new Date(apt.date);
          return getWeekNumber(aptDate) === currentWeek;
        });
        
        setStats({
          pending: pending.length,
          today: todayAppts.length,
          thisWeek: thisWeekAppts.length,
        });
      }
    } catch (error) {
      console.error("Error fetching appointments:", error);
    }
  };

  const getWeekNumber = (date: Date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };

  const handleApprove = async () => {
    if (!selectedAppointment) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/approve/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        toast({
          title: "Approved",
          description: "Appointment confirmed and email sent to student",
        });
        setShowApproveDialog(false);
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to approve appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error approving appointment:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedAppointment || !rejectionReason.trim()) {
      toast({
        title: "Missing Reason",
        description: "Please provide a reason for rejection",
        variant: "destructive",
      });
      return;
    }
    
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/reject/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason: rejectionReason }),
        }
      );

      if (response.ok) {
        toast({
          title: "Rejected",
          description: "Appointment rejected and student notified",
        });
        setShowRejectDialog(false);
        setRejectionReason("");
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to reject appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error rejecting appointment:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    if (!selectedAppointment) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const formData = new FormData();
      formData.append("notes", meetingNotes);
      if (notesFile) {
        formData.append("notes_file", notesFile);
      }

      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/complete/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
          body: formData,
        }
      );

      if (response.ok) {
        toast({
          title: "Completed",
          description: "Appointment marked as completed",
        });
        setShowCompleteDialog(false);
        setMeetingNotes("");
        setNotesFile(null);
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to complete appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error completing appointment:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAbsent = async () => {
    if (!selectedAppointment) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/mark-no-show/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        toast({
          title: "Marked Absent",
          description: "Student marked as no-show",
        });
        setShowAbsentDialog(false);
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to mark absent",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error marking absent:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment || !cancelReason.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide a cancellation reason",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/advisor/appointments/${selectedAppointment.id}/cancel/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason: cancelReason }),
        }
      );

      if (response.ok) {
        toast({
          title: "Cancelled",
          description: "Appointment cancelled successfully",
        });
        setShowCancelDialog(false);
        setCancelReason("");
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to cancel appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error cancelling appointment:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleBookForStudent = async () => {
    if (!bookStudentEmail|| !bookDate || !bookTime || !bookReason.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/advisor/book-for-student/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            student_name: bookStudentName,
            student_id: bookStudentId,
            student_email: bookStudentEmail,
            date: bookDate,
            time: bookTime,
            duration: parseInt(bookDuration),
            location: bookLocation,
            reason: bookReason,
            additional_students: additionalEmails,
          }),
        }
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Appointment booked for student successfully!",
        });
        // Reset form
        setBookStudentName("");
        setBookStudentEmail("");
        setBookStudentId("");
        setBookDate("");
        setBookTime("");
        setBookReason("");
        setAdditionalEmails([]);
        fetchAppointments();
      } else {
        const error = await response.json();
        toast({
          title: "Booking Failed",
          description: error.error || "Unable to book appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error booking for student:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/advisor/settings/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            start_time: startTime,
            end_time: endTime,
            lock: hoursLocked,
          }),
        }
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Working hours saved successfully!",
        });
      } else {
        const error = await response.json();
        toast({
          title: "Error",
          description: error.error || "Failed to save working hours",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error saving working hours:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyLeave = async () => {
    if (!leaveStartDate || !leaveEndDate || !leaveReason.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const formData = new FormData();
      formData.append("start_date", leaveStartDate);
      formData.append("end_date", leaveEndDate);
      formData.append("reason", leaveReason);
      if (substituteAdvisorId) {
        formData.append("substitute_advisor_id", substituteAdvisorId.toString());
      }
      if (leaveProof) {
        formData.append("proof_document", leaveProof);
      }

      const response = await fetch(
        `${API_BASE}/advising/advisor/leaves/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
          body: formData,
        }
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Leave application submitted successfully!",
        });
        // Reset form
        setLeaveStartDate("");
        setLeaveEndDate("");
        setLeaveReason("");
        setLeaveProof(null);
        fetchLeaves();
      } else {
        const error = await response.json();
        toast({
          title: "Error",
          description: error.error || "Failed to submit leave application",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error applying leave:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaves = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${API_BASE}/advising/advisor/leaves/`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setLeaves(data);
      }
    } catch (error) {
      console.error("Error fetching leaves:", error);
    }
  };

  const addAdditionalEmail = () => {
    if (newEmail.trim() && newEmail.includes('@')) {
      setAdditionalEmails([...additionalEmails, newEmail.trim()]);
      setNewEmail("");
    } else {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
    }
  };

  const removeAdditionalEmail = (index: number) => {
    setAdditionalEmails(additionalEmails.filter((_, i) => i !== index));
  };

  const getStatusBadge = (status: string) => {
    // Color-coded badges matching Streamlit app
    const variants: Record<string, { color: string, icon: any, label: string }> = {
      pending: { color: "bg-orange-100 text-orange-800 border-orange-300", icon: AlertCircle, label: "PENDING" },
      reschedule_pending: { color: "bg-orange-100 text-orange-800 border-orange-300", icon: AlertCircle, label: "RESCHEDULE PENDING" },
      confirmed: { color: "bg-green-100 text-green-800 border-green-300", icon: CheckCircle, label: "CONFIRMED" },
      pending_attendance: { color: "bg-purple-100 text-purple-800 border-purple-300", icon: Clock, label: "PENDING ATTENDANCE" },
      completed: { color: "bg-blue-100 text-blue-800 border-blue-300", icon: CheckCircle, label: "COMPLETED" },
      cancelled: { color: "bg-red-100 text-red-800 border-red-300", icon: XCircle, label: "CANCELLED" },
      rejected: { color: "bg-red-100 text-red-800 border-red-300", icon: XCircle, label: "REJECTED" },
      absent: { color: "bg-red-100 text-red-800 border-red-300", icon: XCircle, label: "ABSENT" },
      no_show: { color: "bg-red-100 text-red-800 border-red-300", icon: XCircle, label: "NO SHOW" },
    };
    
    const config = variants[status] || variants.pending;
    const Icon = config.icon;
    
    return (
      <Badge className={`gap-1 ${config.color} border`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Booking Management</h1>
        <p className="text-muted-foreground mt-2">Manage student appointment requests and your schedule</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              Pending Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.pending}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-blue-500" />
              Today's Appointments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.today}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-green-500" />
              This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.thisWeek}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid grid-cols-7 lg:grid-cols-7">
          <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
          <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
          <TabsTrigger value="book">Book Student</TabsTrigger>
          <TabsTrigger value="hours">Hours</TabsTrigger>
          <TabsTrigger value="leave">Leave</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
        </TabsList>

        {/* Pending Requests Tab */}
        <TabsContent value="pending" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5" />
                Pending Appointment Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pendingAppointments.length === 0 ? (
                <p className="text-muted-foreground">No pending requests</p>
              ) : (
                <div className="space-y-4">
                  {pendingAppointments.map((apt) => (
                    <Card key={apt.id} className="border-l-4 border-l-orange-500">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium">{apt.student_name}</span>
                              {getStatusBadge(apt.status)}
                            </div>
                            <p className="text-sm text-muted-foreground">{apt.student_email}</p>
                          </div>
                        </div>
                        
                        <Separator />
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-sm">
                              <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                              {format(new Date(apt.date), "MMM dd, yyyy")}
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              {apt.time} ({apt.duration} min)
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <MapPin className="w-4 h-4 text-muted-foreground" />
                              {apt.location}
                            </div>
                          </div>
                          
                          <div>
                            <p className="text-sm font-medium mb-1">Reason:</p>
                            <p className="text-sm text-muted-foreground">{apt.reason}</p>
                          </div>
                        </div>
                        
                        <Separator />
                        
                        <div className="flex gap-2">
                          <Button
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setShowApproveDialog(true);
                            }}
                            className="flex-1"
                          >
                            <Check className="w-4 h-4 mr-2" />
                            Approve
                          </Button>
                          <Button
                            variant="destructive"
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setShowRejectDialog(true);
                            }}
                            className="flex-1"
                          >
                            <X className="w-4 h-4 mr-2" />
                            Reject
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Confirmed Appointments Tab */}
        <TabsContent value="confirmed" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5" />
                Confirmed Upcoming Appointments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {confirmedAppointments.length === 0 ? (
                <p className="text-muted-foreground">No confirmed appointments</p>
              ) : (
                <div className="space-y-4">
                  {confirmedAppointments.map((apt) => (
                    <Card key={apt.id} className="border-l-4 border-l-green-500">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium">{apt.student_name}</span>
                              {getStatusBadge(apt.status)}
                            </div>
                            <p className="text-sm text-muted-foreground">{apt.student_id_number}</p>
                          </div>
                        </div>
                        
                        <Separator />
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-sm">
                              <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                              {format(new Date(apt.date), "MMMM dd, yyyy")}
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              {apt.time} ({apt.duration} minutes)
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <MapPin className="w-4 h-4 text-muted-foreground" />
                              {apt.location}
                            </div>
                          </div>
                          
                          <div>
                            <p className="text-sm font-medium mb-1">Meeting Topic:</p>
                            <p className="text-sm text-muted-foreground">{apt.reason}</p>
                          </div>
                        </div>
                        
                        <Separator />
                        
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <Button
                              onClick={() => {
                                setSelectedAppointment(apt);
                                setShowCompleteDialog(true);
                              }}
                              variant="default"
                              className="flex-1"
                            >
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Mark Completed
                            </Button>
                            <Button
                              variant="destructive"
                              onClick={() => {
                                setSelectedAppointment(apt);
                                setShowAbsentDialog(true);
                              }}
                              className="flex-1"
                            >
                              <XCircle className="w-4 h-4 mr-2" />
                              Mark Absent
                            </Button>
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setShowCancelDialog(true);
                            }}
                            className="w-full border-orange-500 text-orange-600 hover:bg-orange-50"
                          >
                            <X className="w-4 h-4 mr-2" />
                            Cancel Appointment
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Past Appointments Tab */}
        <TabsContent value="past" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Past Appointments</CardTitle>
            </CardHeader>
            <CardContent>
              {pastAppointments.length === 0 ? (
                <p className="text-muted-foreground">No past appointments</p>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {pastAppointments.map((apt) => (
                    <Card key={apt.id}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-sm">{apt.student_name}</p>
                            <p className="text-xs text-muted-foreground">{apt.student_id_number}</p>
                          </div>
                          {getStatusBadge(apt.status)}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(apt.date), "MMM dd, yyyy")} • {apt.time}
                        </p>
                        <p className="text-xs line-clamp-2">{apt.reason}</p>
                        {apt.meeting_notes && (
                          <div className="mt-2 p-2 bg-muted rounded text-xs">
                            <p className="font-medium">Notes:</p>
                            <p className="text-muted-foreground">{apt.meeting_notes}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Schedule Settings Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Schedule Settings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                Manage your working hours, busy slots, and leave requests
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="cursor-pointer hover:bg-accent/50 transition-colors">
                  <CardContent className="p-6 text-center space-y-2">
                    <Clock className="w-8 h-8 mx-auto text-primary" />
                    <p className="font-medium">Working Hours</p>
                    <p className="text-xs text-muted-foreground">Set your weekly availability schedule</p>
                    <Button variant="outline" size="sm" className="mt-2">
                      Configure
                    </Button>
                  </CardContent>
                </Card>
                
                <Card className="cursor-pointer hover:bg-accent/50 transition-colors">
                  <CardContent className="p-6 text-center space-y-2">
                    <XCircle className="w-8 h-8 mx-auto text-primary" />
                    <p className="font-medium">Busy Slots</p>
                    <p className="text-xs text-muted-foreground">Block specific dates and times</p>
                    <Button variant="outline" size="sm" className="mt-2">
                      Manage
                    </Button>
                  </CardContent>
                </Card>
                
                <Card className="cursor-pointer hover:bg-accent/50 transition-colors">
                  <CardContent className="p-6 text-center space-y-2">
                    <CalendarIcon className="w-8 h-8 mx-auto text-primary" />
                    <p className="font-medium">Apply for Leave</p>
                    <p className="text-xs text-muted-foreground">Request time off with substitute assignment</p>
                    <Button variant="outline" size="sm" className="mt-2">
                      Request Leave
                    </Button>
                  </CardContent>
                </Card>
              </div>
              
              <div className="mt-6 p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-2">Note:</p>
                <p className="text-xs text-muted-foreground">
                  Schedule settings features will be fully implemented in the next phase. 
                  For now, please contact the system administrator to modify your availability or request leave.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Book for Student Tab */}
        <TabsContent value="book" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                Book Appointment for Student
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Student Name *</Label>
                    <Input
                      placeholder="John Doe"
                      value={bookStudentName}
                      onChange={(e) => setBookStudentName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Student ID</Label>
                    <Input
                      placeholder="2023001234"
                      value={bookStudentId}
                      onChange={(e) => setBookStudentId(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Student Email *</Label>
                  <Input
                    type="email"
                    placeholder="student@aurak.ac.ae"
                    value={bookStudentEmail}
                    onChange={(e) => setBookStudentEmail(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Date *</Label>
                    <Input
                      type="date"
                      value={bookDate}
                      onChange={(e) => setBookDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Time *</Label>
                    <Input
                      type="time"
                      value={bookTime}
                      onChange={(e) => setBookTime(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Duration (minutes)</Label>
                    <Input
                      type="number"
                      value={bookDuration}
                      onChange={(e) => setBookDuration(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Location</Label>
                    <Input
                      placeholder="K-136, Building K"
                      value={bookLocation}
                      onChange={(e) => setBookLocation(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Reason *</Label>
                  <Textarea
                    placeholder="Academic planning, course selection..."
                    value={bookReason}
                    onChange={(e) => setBookReason(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Additional Students (Optional)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="colleague@aurak.ac.ae"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addAdditionalEmail();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addAdditionalEmail}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  {additionalEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {additionalEmails.map((email, index) => (
                        <Badge key={index} variant="secondary" className="gap-1">
                          {email}
                          <button
                            onClick={() => removeAdditionalEmail(index)}
                            className="ml-1 hover:text-destructive"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  onClick={handleBookForStudent}
                  disabled={loading || !bookStudentEmail || !bookDate || !bookTime || !bookReason.trim()}
                  className="w-full"
                  size="lg"
                >
                  {loading ? "Booking..." : "Book Appointment"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Working Hours Tab */}
        <TabsContent value="hours" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Configure Working Hours
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Set your default working hours for student appointments
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="lock-hours"
                    checked={hoursLocked}
                    onChange={(e) => setHoursLocked(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <Label htmlFor="lock-hours" className="cursor-pointer">
                    Lock hours for this week (prevent changes)
                  </Label>
                </div>

                <Button
                  onClick={handleSaveWorkingHours}
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? "Saving..." : "Save Working Hours"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leave Management Tab */}
        <TabsContent value="leave" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plane className="w-5 h-5" />
                Apply for Leave
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date *</Label>
                    <Input
                      type="date"
                      value={leaveStartDate}
                      onChange={(e) => setLeaveStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date *</Label>
                    <Input
                      type="date"
                      value={leaveEndDate}
                      onChange={(e) => setLeaveEndDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Reason *</Label>
                  <Textarea
                    placeholder="Medical leave, personal reasons..."
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Proof Document (Optional)</Label>
                  <Input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => setLeaveProof(e.target.files?.[0] || null)}
                    className="cursor-pointer"
                  />
                </div>

                <Button
                  onClick={handleApplyLeave}
                  disabled={loading || !leaveStartDate || !leaveEndDate || !leaveReason.trim()}
                  className="w-full"
                  size="lg"
                >
                  {loading ? "Submitting..." : "Submit Leave Application"}
                </Button>

                <Separator className="my-6" />

                <div>
                  <h3 className="text-lg font-semibold mb-3">Leave History</h3>
                  {leaves.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No leave applications</p>
                  ) : (
                    <div className="space-y-2">
                      {leaves.map((leave: any) => (
                        <Card key={leave.id}>
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-medium">
                                  {format(new Date(leave.start_date), "MMM dd")} - {format(new Date(leave.end_date), "MMM dd, yyyy")}
                                </p>
                                <p className="text-sm text-muted-foreground">{leave.reason}</p>
                              </div>
                              <Badge variant={leave.status === 'approved' ? 'default' : 'secondary'}>
                                {leave.status}
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Cancel Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment?</DialogTitle>
            <DialogDescription>
              Provide a reason for cancellation. The student will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Textarea
              placeholder="Reason for cancellation..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Appointment
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelAppointment}
              disabled={loading || !cancelReason.trim()}
            >
              {loading ? "Cancelling..." : "Cancel Appointment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Appointment?</DialogTitle>
            <DialogDescription>
              This will confirm the appointment and send a calendar invite to the student.
            </DialogDescription>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-2 py-4">
              <p><strong>Student:</strong> {selectedAppointment.student_name}</p>
              <p><strong>Date:</strong> {format(new Date(selectedAppointment.date), "MMM dd, yyyy")}</p>
              <p><strong>Time:</strong> {selectedAppointment.time}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApproveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleApprove} disabled={loading}>
              {loading ? "Approving..." : "Approve & Send Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Appointment</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this appointment request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Rejection Reason *</Label>
              <Textarea
                placeholder="E.g., Time slot no longer available, please reschedule..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleReject} 
              disabled={loading || !rejectionReason.trim()}
            >
              {loading ? "Rejecting..." : "Reject Appointment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Mark as Completed</DialogTitle>
            <DialogDescription>
              Add meeting notes and optional supporting documents.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Meeting Notes</Label>
              <Textarea
                placeholder="Summary of discussion, action items, recommendations..."
                value={meetingNotes}
                onChange={(e) => setMeetingNotes(e.target.value)}
                rows={6}
              />
            </div>
            <div className="space-y-2">
              <Label>Attach Document (Optional)</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setNotesFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="notes-file"
                />
                <Button
                  variant="outline"
                  onClick={() => document.getElementById("notes-file")?.click()}
                  className="w-full"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {notesFile ? notesFile.name : "Choose File"}
                </Button>
                {notesFile && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setNotesFile(null)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCompleteDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleComplete} disabled={loading}>
              {loading ? "Saving..." : "Mark Completed"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Absent Dialog */}
      <Dialog open={showAbsentDialog} onOpenChange={setShowAbsentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as Absent?</DialogTitle>
            <DialogDescription>
              This will mark the student as no-show for this appointment.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAbsentDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleMarkAbsent} disabled={loading}>
              {loading ? "Processing..." : "Mark as Absent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BookingManagement;
