import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue 
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar as CalendarIcon, Clock, MapPin, User, Upload, X, CheckCircle, AlertCircle, XCircle, Star, Download, RotateCcw, Plus, Minus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

// Types
interface Advisor {
  id: number;
  name: string;
  email: string;
  department: string;
  office_location: string;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

interface Appointment {
  id: number;
  advisor_id?: number;
  date: string;
  time: string;
  duration: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'reschedule_pending' | 'pending_attendance' | 'absent';
  reason: string;
  location: string;
  advisor_name: string;
  advisor_email: string;
  advisor_department: string;
  meeting_notes?: string;
  feedback?: string;
  created_at: string;
}

const AdvisorBooking = () => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [duration, setDuration] = useState<string>("30");
  const [reason, setReason] = useState<string>("");
  const [location, setLocation] = useState<string>("online");
  const [scheduleFile, setScheduleFile] = useState<File | null>(null);
  
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  const [selectedAdvisor, setSelectedAdvisor] = useState<number | null>(null);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showRescheduleDialog, setShowRescheduleDialog] = useState(false);
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  
  // Reschedule state
  const [rescheduleDate, setRescheduleDate] = useState<Date>();
  const [rescheduleTime, setRescheduleTime] = useState<string>("");
  const [rescheduleReason, setRescheduleReason] = useState<string>("");
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlot[]>([]);
  
  // Colleague emails state
  const [colleagueEmails, setColleagueEmails] = useState<string[]>([]);
  const [newColleagueEmail, setNewColleagueEmail] = useState<string>("");
  
  // Feedback state
  const [feedbackRating, setFeedbackRating] = useState<number>(0);
  const [feedbackComment, setFeedbackComment] = useState<string>("");
  
  // Schedule upload state
  const [showScheduleUploadDialog, setShowScheduleUploadDialog] = useState(false);
  const [scheduleUploadFile, setScheduleUploadFile] = useState<File | null>(null);

  const API_BASE = "http://localhost:8000/api";

  // Fetch advisors on mount
  useEffect(() => {
    fetchAdvisors();
    fetchAppointments();
  }, []);

  // Fetch available slots when date or advisor changes
  useEffect(() => {
    if (selectedDate && selectedAdvisor) {
      fetchAvailableSlots();
    }
  }, [selectedDate, selectedAdvisor]);
  
  // Fetch reschedule slots when reschedule date changes
  useEffect(() => {
    if (rescheduleDate && selectedAppointment) {
      fetchRescheduleSlots();
    }
  }, [rescheduleDate]);

  const fetchAdvisors = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${API_BASE}/advising/advisors/`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setAdvisors(data);
        if (data.length > 0) {
          setSelectedAdvisor(data[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching advisors:", error);
    }
  };

  const fetchAvailableSlots = async () => {
    if (!selectedDate || !selectedAdvisor) return;
    
    setLoadingSlots(true);
    try {
      const token = localStorage.getItem("access_token");
      const formattedDate = format(selectedDate, "yyyy-MM-dd");
      
      const response = await fetch(
        `${API_BASE}/advising/appointments/available-slots/?advisor_id=${selectedAdvisor}&date=${formattedDate}&duration=${duration}`,
        {
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        setAvailableSlots(data.slots || []);
      }
    } catch (error) {
      console.error("Error fetching slots:", error);
      toast({
        title: "Error",
        description: "Failed to load available time slots",
        variant: "destructive",
      });
    } finally {
      setLoadingSlots(false);
    }
  };

  const fetchAppointments = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${API_BASE}/advising/appointments/my/`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setAppointments(data);
      }
    } catch (error) {
      console.error("Error fetching appointments:", error);
    }
  };

  const handleBookAppointment = async () => {
    if (!selectedDate || !selectedTime || !selectedAdvisor || !reason.trim()) {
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
      const userId = localStorage.getItem("user_id");
      
      const formData = new FormData();
      formData.append("student_id", userId || "");
      formData.append("advisor_id", selectedAdvisor.toString());
      formData.append("date", format(selectedDate, "yyyy-MM-dd"));
      formData.append("time", selectedTime);
      formData.append("duration", duration);
      formData.append("location", location);
      formData.append("reason", reason);
      formData.append("booked_by", "student");
      formData.append("colleague_emails", JSON.stringify(colleagueEmails));
      
      if (scheduleFile) {
        formData.append("schedule_file", scheduleFile);
      }

      const response = await fetch(`${API_BASE}/advising/appointments/book/`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: "Appointment booked successfully! Waiting for advisor confirmation.",
        });
        
        // Reset form
        setSelectedTime("");
        setReason("");
        setScheduleFile(null);
        setLocation("online");
        
        // Refresh appointments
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
      console.error("Error booking appointment:", error);
      toast({
        title: "Error",
        description: "An error occurred while booking",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment) return;

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/cancel/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ cancelled_by: "student" }),
        }
      );

      if (response.ok) {
        toast({
          title: "Cancelled",
          description: "Appointment cancelled successfully",
        });
        setShowCancelDialog(false);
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

  const fetchRescheduleSlots = async () => {
    if (!rescheduleDate || !selectedAppointment) return;

    setLoadingSlots(true);
    try {
      const token = localStorage.getItem("access_token");
      const formattedDate = format(rescheduleDate, "yyyy-MM-dd");
      
      const response = await fetch(
        `${API_BASE}/advising/available-slots/?advisor_id=${selectedAppointment.advisor_id || selectedAdvisor}&date=${formattedDate}`,
        {
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRescheduleSlots(data.available_slots || []);
      }
    } catch (error) {
      console.error("Error fetching reschedule slots:", error);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleRescheduleAppointment = async () => {
    if (!selectedAppointment || !rescheduleDate || !rescheduleTime || !rescheduleReason.trim()) {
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
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/reschedule/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            date: format(rescheduleDate, "yyyy-MM-dd"),
            time: rescheduleTime,
            duration: selectedAppointment.duration,
            location: selectedAppointment.location,
            reschedule_reason: rescheduleReason,
          }),
        }
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Reschedule request submitted successfully!",
        });
        setShowRescheduleDialog(false);
        setRescheduleDate(undefined);
        setRescheduleTime("");
        setRescheduleReason("");
        fetchAppointments();
      } else {
        const error = await response.json();
        toast({
          title: "Reschedule Failed",
          description: error.error || "Cannot reschedule appointment",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error rescheduling:", error);
      toast({
        title: "Error",
        description: "An error occurred while rescheduling",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadNotes = async (appointmentId: number) => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${appointmentId}/notes/download/`,
        {
          headers: {
            "Authorization": `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        // Open file in new tab
        window.open(`http://localhost:8000${data.file_url}`, '_blank');
      } else {
        toast({
          title: "Error",
          description: "Meeting notes not available",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error downloading notes:", error);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!selectedAppointment || feedbackRating === 0) {
      toast({
        title: "Rating Required",
        description: "Please select a rating",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch(
        `${API_BASE}/advising/appointments/${selectedAppointment.id}/feedback/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            rating: feedbackRating,
            feedback: feedbackComment,
          }),
        }
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Feedback submitted successfully!",
        });
        setShowFeedbackDialog(false);
        setFeedbackRating(0);
        setFeedbackComment("");
        fetchAppointments();
      } else {
        toast({
          title: "Error",
          description: "Failed to submit feedback",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error submitting feedback:", error);
    } finally {
      setLoading(false);
    }
  };

  const addColleagueEmail = () => {
    if (newColleagueEmail.trim() && newColleagueEmail.includes('@')) {
      setColleagueEmails([...colleagueEmails, newColleagueEmail.trim()]);
      setNewColleagueEmail("");
    } else {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
    }
  };

  const removeColleagueEmail = (index: number) => {
    setColleagueEmails(colleagueEmails.filter((_, i) => i !== index));
  };

  const handleUploadSchedule = async () => {
    if (!scheduleUploadFile) {
      toast({
        title: "No File Selected",
        description: "Please select an Excel or CSV file to upload",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const formData = new FormData();
      formData.append("file", scheduleUploadFile);

      const response = await fetch(
        `${API_BASE}/advising/student-schedule/upload/`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
          },
          body: formData,
        }
      );

      if (response.ok) {
        const data = await response.json();
        toast({
          title: "Success",
          description: data.message || "Schedule uploaded successfully!",
        });
        setShowScheduleUploadDialog(false);
        setScheduleUploadFile(null);
      } else {
        const error = await response.json();
        toast({
          title: "Upload Failed",
          description: error.error || "Unable to upload schedule",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error uploading schedule:", error);
      toast({
        title: "Error",
        description: "An error occurred while uploading",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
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

  const upcomingAppointments = appointments.filter(
    apt => ['pending', 'confirmed'].includes(apt.status)
  );
  
  const pastAppointments = appointments.filter(
    apt => ['completed', 'cancelled', 'no_show'].includes(apt.status)
  );

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Advisor Booking</h1>
        <p className="text-muted-foreground mt-2">Book and manage appointments with your assigned advisor</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Book New Appointment */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5" />
                Book New Appointment
              </CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowScheduleUploadDialog(true)}
                className="gap-2"
              >
                <Upload className="w-4 h-4" />
                Upload Schedule
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Advisor Selection */}
            <div className="space-y-2">
              <Label>Select Advisor</Label>
              <Select
                value={selectedAdvisor?.toString() || ""}
                onValueChange={(value) => setSelectedAdvisor(parseInt(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose an advisor" />
                </SelectTrigger>
                <SelectContent>
                  {advisors.map((advisor) => (
                    <SelectItem key={advisor.id} value={advisor.id.toString()}>
                      <div className="flex flex-col">
                        <span className="font-medium">{advisor.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {advisor.department} • {advisor.office_location}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="grid md:grid-cols-2 gap-6">
              {/* Date Picker */}
              <div className="space-y-2">
                <Label>Select Date</Label>
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => date < new Date() || date.getDay() === 0 || date.getDay() === 6}
                  className="rounded-md border"
                />
              </div>

              {/* Time Slots */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Duration</Label>
                  <Select value={duration} onValueChange={setDuration}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">15 minutes</SelectItem>
                      <SelectItem value="30">30 minutes</SelectItem>
                      <SelectItem value="45">45 minutes</SelectItem>
                      <SelectItem value="60">60 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Available Time Slots</Label>
                  {!selectedDate ? (
                    <p className="text-sm text-muted-foreground">Please select a date first</p>
                  ) : loadingSlots ? (
                    <p className="text-sm text-muted-foreground">Loading slots...</p>
                  ) : availableSlots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No available slots for this date</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                      {availableSlots.map((slot) => (
                        <Button
                          key={slot.time}
                          variant={selectedTime === slot.time ? "default" : "outline"}
                          size="sm"
                          disabled={!slot.available}
                          onClick={() => setSelectedTime(slot.time)}
                          className="justify-start"
                        >
                          <Clock className="w-3 h-3 mr-2" />
                          {slot.time}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* Additional Details */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Meeting Location</Label>
                <Select value={location} onValueChange={setLocation}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">Online (Teams/Zoom)</SelectItem>
                    <SelectItem value="office">Advisor's Office</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Reason for Appointment *</Label>
                <Textarea
                  placeholder="Describe the purpose of your appointment..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                />
              </div>

              {/* Colleague Emails Section */}
              <div className="space-y-2">
                <Label>Invite Colleagues (Optional)</Label>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="colleague@aurak.ac.ae"
                      value={newColleagueEmail}
                      onChange={(e) => setNewColleagueEmail(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addColleagueEmail();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={addColleagueEmail}
                      title="Add email"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  {colleagueEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {colleagueEmails.map((email, index) => (
                        <Badge key={index} variant="secondary" className="gap-1">
                          {email}
                          <button
                            onClick={() => removeColleagueEmail(index)}
                            className="ml-1 hover:text-destructive"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Upload Class Schedule (Optional)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => setScheduleFile(e.target.files?.[0] || null)}
                    className="hidden"
                    id="schedule-upload"
                  />
                  <Button
                    variant="outline"
                    onClick={() => document.getElementById("schedule-upload")?.click()}
                    className="w-full"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {scheduleFile ? scheduleFile.name : "Choose File"}
                  </Button>
                  {scheduleFile && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setScheduleFile(null)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <Button
              onClick={handleBookAppointment}
              disabled={loading || !selectedDate || !selectedTime || !reason.trim()}
              className="w-full"
              size="lg"
            >
              {loading ? "Booking..." : "Book Appointment"}
            </Button>
          </CardContent>
        </Card>

        {/* Right Column - Upcoming Appointments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Upcoming
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingAppointments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No upcoming appointments</p>
            ) : (
              upcomingAppointments.map((apt) => (
                <Card key={apt.id} className="cursor-pointer hover:bg-accent/50 transition-colors">
                  <CardContent className="p-4 space-y-2" onClick={() => {
                    setSelectedAppointment(apt);
                    setShowDetailsDialog(true);
                  }}>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <p className="font-medium text-sm">{apt.advisor_name}</p>
                        <p className="text-xs text-muted-foreground">{apt.advisor_department}</p>
                      </div>
                      {getStatusBadge(apt.status)}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CalendarIcon className="w-3 h-3" />
                      {format(new Date(apt.date), "MMM dd, yyyy")}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {apt.time} ({apt.duration} min)
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="w-3 h-3" />
                      {apt.location}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Past Appointments */}
      {pastAppointments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past Appointments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pastAppointments.map((apt) => (
                <Card key={apt.id} className="cursor-pointer hover:bg-accent/50 transition-colors">
                  <CardContent className="p-4 space-y-2" onClick={() => {
                    setSelectedAppointment(apt);
                    setShowDetailsDialog(true);
                  }}>
                    <div className="flex items-start justify-between">
                      <p className="font-medium text-sm">{apt.advisor_name}</p>
                      {getStatusBadge(apt.status)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(apt.date), "MMM dd, yyyy")} • {apt.time}
                    </div>
                    <p className="text-xs line-clamp-2">{apt.reason}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Appointment Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Appointment Details</DialogTitle>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                {getStatusBadge(selectedAppointment.status)}
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{selectedAppointment.advisor_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">
                    {format(new Date(selectedAppointment.date), "MMMM dd, yyyy")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">
                    {selectedAppointment.time} ({selectedAppointment.duration} minutes)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{selectedAppointment.location}</span>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-sm font-medium mb-1">Reason</p>
                <p className="text-sm text-muted-foreground">{selectedAppointment.reason}</p>
              </div>
              {selectedAppointment.meeting_notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm font-medium mb-1">Meeting Notes</p>
                    <p className="text-sm text-muted-foreground">{selectedAppointment.meeting_notes}</p>
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter className="gap-2 flex-col sm:flex-row">
            {/* Download Notes button for completed appointments */}
            {selectedAppointment?.status === 'completed' && selectedAppointment?.meeting_notes && (
              <Button
                variant="outline"
                onClick={() => handleDownloadNotes(selectedAppointment.id)}
                className="gap-2"
              >
                <Download className="w-4 h-4" />
                Download Notes
              </Button>
            )}
            
            {/* Feedback button for completed appointments */}
            {selectedAppointment?.status === 'completed' && (
              <Button
                variant="outline"
                onClick={() => {
                  setShowDetailsDialog(false);
                  setShowFeedbackDialog(true);
                }}
                className="gap-2"
              >
                <Star className="w-4 h-4" />
                Leave Feedback
              </Button>
            )}
            
            {/* Reschedule button for pending/confirmed appointments */}
            {(selectedAppointment?.status === 'pending' || selectedAppointment?.status === 'confirmed') && (
              <Button
                variant="outline"
                onClick={() => {
                  setShowDetailsDialog(false);
                  setShowRescheduleDialog(true);
                }}
                className="gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reschedule
              </Button>
            )}
            
            {/* Cancel button for pending/confirmed appointments */}
            {(selectedAppointment?.status === 'pending' || selectedAppointment?.status === 'confirmed') && (
              <Button
                variant="destructive"
                onClick={() => {
                  setShowDetailsDialog(false);
                  setShowCancelDialog(true);
                }}
              >
                Cancel
              </Button>
            )}
            
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment?</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this appointment? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Appointment
            </Button>
            <Button variant="destructive" onClick={handleCancelAppointment} disabled={loading}>
              {loading ? "Cancelling..." : "Yes, Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog open={showRescheduleDialog} onOpenChange={setShowRescheduleDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
            <DialogDescription>
              Select a new date and time. Your reschedule request will be sent to the advisor for approval.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>New Date</Label>
                <Calendar
                  mode="single"
                  selected={rescheduleDate}
                  onSelect={setRescheduleDate}
                  disabled={(date) => date < new Date()}
                  className="rounded-md border"
                />
              </div>
              
              <div className="space-y-3">
                <Label>New Time</Label>
                {loadingSlots ? (
                  <p className="text-sm text-muted-foreground">Loading available slots...</p>
                ) : rescheduleSlots.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto">
                    {rescheduleSlots.map((slot) => (
                      <Button
                        key={slot.time}
                        variant={rescheduleTime === slot.time ? "default" : "outline"}
                        onClick={() => setRescheduleTime(slot.time)}
                        disabled={!slot.available}
                        size="sm"
                        className="w-full"
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                ) : rescheduleDate ? (
                  <p className="text-sm text-muted-foreground">No available slots for this date</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Please select a date first</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Reason for Rescheduling *</Label>
              <Textarea
                placeholder="Explain why you need to reschedule..."
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRescheduleDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleRescheduleAppointment}
              disabled={loading || !rescheduleDate || !rescheduleTime || !rescheduleReason.trim()}
            >
              {loading ? "Submitting..." : "Submit Reschedule Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feedback Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Leave Feedback</DialogTitle>
            <DialogDescription>
              How was your advising appointment? Your feedback helps us improve.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Rating *</Label>
              <div className="flex gap-2 justify-center py-4">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setFeedbackRating(star)}
                    className="transition-all hover:scale-110"
                  >
                    <Star
                      className={`w-8 h-8 ${
                        star <= feedbackRating
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              {feedbackRating > 0 && (
                <p className="text-sm text-center text-muted-foreground">
                  {["Poor", "Fair", "Good", "Very Good", "Excellent"][feedbackRating - 1]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Comments (Optional)</Label>
              <Textarea
                placeholder="Share your experience..."
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                rows={4}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFeedbackDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmitFeedback}
              disabled={loading || feedbackRating === 0}
            >
              {loading ? "Submitting..." : "Submit Feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Upload Dialog */}
      <Dialog open={showScheduleUploadDialog} onOpenChange={setShowScheduleUploadDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Class Schedule</DialogTitle>
            <DialogDescription>
              Upload your class schedule in Excel (.xlsx, .xls) or CSV format.
              Required columns: Day, Start Time, End Time, Course Name (optional)
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setScheduleUploadFile(e.target.files?.[0] || null)}
                className="hidden"
                id="schedule-file-upload"
              />
              <label
                htmlFor="schedule-file-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-12 h-12 text-gray-400" />
                <p className="text-sm font-medium">
                  {scheduleUploadFile ? scheduleUploadFile.name : "Click to select file"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Excel (.xlsx, .xls) or CSV format
                </p>
              </label>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm font-medium text-blue-900 mb-2">File Format:</p>
              <ul className="text-xs text-blue-800 space-y-1">
                <li>• Day: Monday, Tuesday, Wednesday, etc.</li>
                <li>• Start Time: 09:00 (HH:MM format)</li>
                <li>• End Time: 10:30 (HH:MM format)</li>
                <li>• Course Name: CS101 (optional)</li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowScheduleUploadDialog(false);
              setScheduleUploadFile(null);
            }}>
              Cancel
            </Button>
            <Button
              onClick={handleUploadSchedule}
              disabled={loading || !scheduleUploadFile}
            >
              {loading ? "Uploading..." : "Upload Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdvisorBooking;
