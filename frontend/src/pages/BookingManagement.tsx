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
  XCircle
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
        const pending = data.filter((apt: Appointment) => 
          apt.status === 'pending' || apt.status === 'reschedule_pending'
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

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", icon: any }> = {
      pending: { variant: "outline", icon: AlertCircle },
      reschedule_pending: { variant: "outline", icon: AlertCircle },
      confirmed: { variant: "default", icon: CheckCircle },
      completed: { variant: "secondary", icon: CheckCircle },
      cancelled: { variant: "destructive", icon: XCircle },
      rejected: { variant: "destructive", icon: XCircle },
      absent: { variant: "destructive", icon: XCircle },
    };
    
    const config = variants[status] || variants.pending;
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="w-3 h-3" />
        {status.replace('_', ' ').toUpperCase()}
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
        <TabsList>
          <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
          <TabsTrigger value="confirmed">Confirmed ({confirmedAppointments.length})</TabsTrigger>
          <TabsTrigger value="past">Past ({pastAppointments.length})</TabsTrigger>
          <TabsTrigger value="schedule">Schedule Settings</TabsTrigger>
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
      </Tabs>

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
