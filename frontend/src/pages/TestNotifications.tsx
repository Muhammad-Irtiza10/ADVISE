import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Mail, Bell, Play, CheckCircle, XCircle, RefreshCw } from "lucide-react";

export default function TestNotifications() {
  const { toast } = useToast();
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  
  // Form state for simulation
  const [term, setTerm] = useState("2026SP");
  const [courseCode, setCourseCode] = useState("");
  const [sectionNumber, setSectionNumber] = useState("");

  // Load available courses on mount
  const loadAvailableCourses = async () => {
    setIsLoadingCourses(true);
    try {
      const response = await fetch(`http://localhost:8000/api/flowchart/schedule/?term=${term}`);
      const data = await response.json();
      
      // Filter courses with available seats
      const coursesWithSeats = data.sections
        .filter((s: any) => s.available_seats > 0)
        .slice(0, 10); // Get first 10
      
      setAvailableCourses(coursesWithSeats);
      
      // Auto-populate with first course
      if (coursesWithSeats.length > 0) {
        setCourseCode(coursesWithSeats[0].course_code);
        setSectionNumber(coursesWithSeats[0].section_number);
      }
    } catch (error) {
      console.error("Failed to load courses:", error);
    } finally {
      setIsLoadingCourses(false);
    }
  };

  const testEmailConfiguration = async () => {
    setIsTestingEmail(true);
    setTestResult(null);
    
    try {
      const token = localStorage.getItem("access_token");
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please log in first",
          variant: "destructive",
        });
        return;
      }

      const response = await fetch("http://localhost:8000/api/flowchart/watchlist/test-email/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (response.ok) {
        setTestResult({ success: true, data });
        toast({
          title: "✅ Test Email Sent!",
          description: "Check your email inbox (and spam folder)",
        });
      } else {
        setTestResult({ success: false, data });
        toast({
          title: "❌ Email Failed",
          description: data.error || "Failed to send test email",
          variant: "destructive",
        });
      }
    } catch (error) {
      setTestResult({ success: false, error: String(error) });
      toast({
        title: "Error",
        description: "Network error - is the backend running?",
        variant: "destructive",
      });
    } finally {
      setIsTestingEmail(false);
    }
  };

  const simulateSeatOpening = async () => {
    setIsSimulating(true);
    setTestResult(null);

    try {
      const token = localStorage.getItem("access_token");
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please log in first",
          variant: "destructive",
        });
        return;
      }

      const sectionKey = `${term}|${courseCode}|${sectionNumber}`;

      // Step 1: Add to watchlist
      toast({
        title: "Step 1/3: Adding to watchlist...",
        description: `${courseCode} ${sectionNumber}`,
      });

      const addResponse = await fetch("http://localhost:8000/api/flowchart/watchlist/add/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          term,
          course_code: courseCode,
          section_number: sectionNumber,
          section_key: sectionKey,
        }),
      });

      if (!addResponse.ok) {
        const addData = await addResponse.json();
        toast({
          title: "❌ Failed to add to watchlist",
          description: addData.error || "Could not add section",
          variant: "destructive",
        });
        return;
      }

      // Step 2: Simulate opening
      toast({
        title: "Step 2/3: Simulating seat opening...",
        description: "This may take a moment",
      });

      const simResponse = await fetch("http://localhost:8000/api/flowchart/watchlist/simulate-opening/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          section_key: sectionKey,
          term,
        }),
      });

      const simData = await simResponse.json();

      if (simResponse.ok) {
        setTestResult({ success: true, data: simData });
        toast({
          title: "✅ Success! Check Your Email!",
          description: `${simData.notifications_sent} notification(s) sent`,
        });
      } else {
        setTestResult({ success: false, data: simData });
        toast({
          title: "⚠️ Simulation Issue",
          description: simData.error || simData.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      setTestResult({ success: false, error: String(error) });
      toast({
        title: "Error",
        description: "Network error - is the backend running?",
        variant: "destructive",
      });
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Test Notification System</h1>
        <p className="text-muted-foreground">
          Test the email notification system before using it with real watchlists
        </p>
      </div>

      <div className="grid gap-6">
        {/* Test 1: Basic Email */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Test 1: Email Configuration
            </CardTitle>
            <CardDescription>
              Send a test email to verify the email system is working
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={testEmailConfiguration}
              disabled={isTestingEmail}
              size="lg"
              className="w-full"
            >
              <Mail className="h-4 w-4 mr-2" />
              {isTestingEmail ? "Sending..." : "Send Test Email"}
            </Button>
          </CardContent>
        </Card>

        {/* Test 2: Simulate Seat Opening */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Test 2: Simulate Seat Opening
            </CardTitle>
            <CardDescription>
              Simulate a seat opening for a course and receive a notification email
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-muted-foreground">
                Select a course from available Spring 2026 courses:
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={loadAvailableCourses}
                disabled={isLoadingCourses}
              >
                <RefreshCw className={`h-3 w-3 mr-1 ${isLoadingCourses ? 'animate-spin' : ''}`} />
                Load Courses
              </Button>
            </div>
            
            {availableCourses.length > 0 && (
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Select Course</label>
                  <Select
                    value={`${courseCode}|${sectionNumber}`}
                    onValueChange={(value) => {
                      const [code, section] = value.split('|');
                      setCourseCode(code);
                      setSectionNumber(section);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a course..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCourses.map((course) => (
                        <SelectItem
                          key={course.section_key}
                          value={`${course.course_code}|${course.section_number}`}
                        >
                          {course.course_code} §{course.section_number} - {course.course_title} ({course.available_seats} seats)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm">
                  <p className="font-medium">Selected:</p>
                  <p className="text-muted-foreground">
                    {courseCode} section {sectionNumber} (Term: {term})
                  </p>
                </div>
              </div>
            )}
            
            {availableCourses.length === 0 && !isLoadingCourses && (
              <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-sm">
                <p className="font-medium mb-1">⚠️ No courses loaded</p>
                <p className="text-muted-foreground">Click "Load Courses" to fetch available courses with seats</p>
              </div>
            )}

            <Button
              onClick={simulateSeatOpening}
              disabled={isSimulating || !courseCode || !sectionNumber}
              size="lg"
              className="w-full"
              variant="default"
            >
              <Play className="h-4 w-4 mr-2" />
              {isSimulating ? "Running Simulation..." : "Run Full Test"}
            </Button>
            
            {(!courseCode || !sectionNumber) && (
              <p className="text-xs text-center text-muted-foreground">
                Load and select a course first
              </p>
            )}
          </CardContent>
        </Card>

        {/* Test Results */}
        {testResult && (
          <Card className={testResult.success ? "border-green-500" : "border-red-500"}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {testResult.success ? (
                  <>
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    Test Passed
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-red-500" />
                    Test Failed
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="bg-secondary/50 p-4 rounded-lg text-sm overflow-auto">
                {JSON.stringify(testResult.data || testResult.error, null, 2)}
              </pre>
              
              {testResult.success && testResult.data?.notified_users && (
                <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                  <p className="text-sm font-medium">📧 Email sent to:</p>
                  <ul className="list-disc list-inside mt-2">
                    {testResult.data.notified_users.map((email: string) => (
                      <li key={email} className="text-sm text-muted-foreground">{email}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Instructions Card */}
        <Card className="bg-blue-500/5 border-blue-500/20">
          <CardHeader>
            <CardTitle className="text-base">💡 How to Test</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2 text-muted-foreground">
            <p><strong>Step 1:</strong> Click "Send Test Email" to verify email system works</p>
            <p><strong>Step 2:</strong> Click "Load Courses" to see available Spring 2026 courses</p>
            <p><strong>Step 3:</strong> Select any course from the dropdown</p>
            <p><strong>Step 4:</strong> Click "Run Full Test" and check your email!</p>
            <p className="pt-2 border-t border-border">• Email goes to your registered address</p>
            <p>• Check spam folder if not in inbox</p>
            <p>• Backend must be running on <code className="bg-secondary px-1 py-0.5 rounded">localhost:8000</code></p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
