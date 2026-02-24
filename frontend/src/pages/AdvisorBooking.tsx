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
import { Calendar as CalendarIcon, Clock, MapPin, User, Upload, X, CheckCircle, AlertCircle, XCircle } from "lucide-react";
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
  date: string;
  time: string;
  duration: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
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

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", icon: any }> = {
      pending: { variant: "outline", icon: AlertCircle },
      confirmed: { variant: "default", icon: CheckCircle },
      completed: { variant: "secondary", icon: CheckCircle },
      cancelled: { variant: "destructive", icon: XCircle },
      no_show: { variant: "destructive", icon: XCircle },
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
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="w-5 h-5" />
              Book New Appointment
            </CardTitle>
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
          <DialogFooter className="gap-2">
            {selectedAppointment?.status === 'pending' || selectedAppointment?.status === 'confirmed' ? (
              <Button
                variant="destructive"
                onClick={() => {
                  setShowDetailsDialog(false);
                  setShowCancelDialog(true);
                }}
              >
                Cancel Appointment
              </Button>
            ) : null}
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
    </div>
  );
};

export default AdvisorBooking;
