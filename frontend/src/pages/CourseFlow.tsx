import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import cytoscape from "cytoscape";
import axios from "axios";

interface Course {
  code: string;
  title: string;
  credits: number;
  year: string;
  semester: string;
  status?: string;  // Added by backend (from transcript)
  grade?: string;   // Added by backend (from transcript)
  prerequisites: any[];
  corequisites: any[];
}

interface TranscriptCourse {
  course_code: string;
  course_title?: string;
  status: string;
  grade?: string;
  term?: string; // e.g., "Fall 2024", "Spring 2025"
  calculated_year?: string; // e.g., "Y1", "Y2"
  calculated_semester?: string; // e.g., "S1", "S2", "S3"
}

interface FlowchartData {
  transcript: TranscriptCourse[];
  courses: Course[];
  major?: string;  // e.g., "CS", "CE", "SE"
  academic_year?: string;  // e.g., "2018-2019"
}

// Helper function to match courses with OR logic
const findTranscriptMatch = (courseCode: string, transcriptMap: Map<string, TranscriptCourse>): TranscriptCourse | undefined => {
  // Check if course code contains "OR"
  if (courseCode.includes(" OR ")) {
    // Split by " OR " and check each option
    const courseOptions = courseCode.split(" OR ").map(c => c.trim());
    
    // Status priority: completed > in_progress > failed > not_taken
    const statusPriority: { [key: string]: number } = {
      completed: 4,
      in_progress: 3,
      failed: 2,
      not_taken: 1
    };
    
    let bestMatch: TranscriptCourse | undefined = undefined;
    let highestPriority = 0;
    
    // Check each option
    for (const option of courseOptions) {
      const match = transcriptMap.get(option);
      if (match) {
        const priority = statusPriority[match.status] || 0;
        if (priority > highestPriority) {
          bestMatch = match;
          highestPriority = priority;
        }
      }
    }
    
    return bestMatch;
  } else {
    // Simple exact match
    return transcriptMap.get(courseCode);
  }
};

const CourseFlow = () => {
  // Major code to full name mapping
  const MAJOR_NAMES: Record<string, string> = {
    "CS": "Computer Science (CS)",
    "CE": "Computer Engineering (CE)",
    "SE": "Software Engineering (SE)"
  };
  
  const cyRef = useRef<HTMLDivElement>(null);
  const cyInstance = useRef<cytoscape.Core | null>(null);
  const selectedNodesRef = useRef<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FlowchartData | null>(null);
  const [showLegend, setShowLegend] = useState(false);
  const [showZoomControls, setShowZoomControls] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(1.0);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [tooltipContent, setTooltipContent] = useState<any[]>([]);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [showUnmatchedModal, setShowUnmatchedModal] = useState(false);
  const [unmatchedCourses, setUnmatchedCourses] = useState<TranscriptCourse[]>([]);
  const [courseMapping, setCourseMapping] = useState<Map<string, string>>(new Map()); // Maps placeholder ID to transcript course code
  const [showMajorSelectModal, setShowMajorSelectModal] = useState(false);
  const [tempSelectedMajor, setTempSelectedMajor] = useState<string>(
    sessionStorage.getItem('advisor_temp_major') || ''
  );

  useEffect(() => {
    fetchFlowchartData();
  }, []);

  const fetchFlowchartData = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      const advisorTempMajor = sessionStorage.getItem('advisor_temp_major');
      
      // Build query params for advisor
      let queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';
      
      // Add major override if advisor has selected one
      if (userType === 'advisor' && advisorTempMajor) {
        queryParams += (queryParams ? '&' : '?') + `major_override=${advisorTempMajor}`;
      }
      
      console.log("[FLOWCHART] Fetching flowchart data...");
      console.log("[FLOWCHART] User type:", userType);
      console.log("[FLOWCHART] Current student ID:", currentStudentId);
      console.log("[FLOWCHART] Query params:", queryParams);
      console.log("[FLOWCHART] Full URL:", `http://localhost:8000/api/flowchart/${queryParams}`);
      
      const response = await axios.get<FlowchartData & { course_mappings?: Record<string, string> }>(`http://localhost:8000/api/flowchart/${queryParams}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      console.log("[FLOWCHART] Response received successfully");
      console.log("[FLOWCHART] Major:", response.data.major);
      console.log("[FLOWCHART] Academic year:", response.data.academic_year);
      console.log("[FLOWCHART] Number of courses:", response.data.courses?.length);
      
      setData(response.data);
      
      // Load saved course mappings from backend
      if (response.data.course_mappings) {
        setCourseMapping(new Map(Object.entries(response.data.course_mappings)));
      }
      
      setLoading(false);
    } catch (err: any) {
      console.error("[FLOWCHART] Error fetching flowchart:", err);
      console.error("[FLOWCHART] Error response:", err.response);
      console.error("[FLOWCHART] Error data:", err.response?.data);
      const errorMessage = err.response?.data?.error || "Failed to load flowchart data";
      console.error("[FLOWCHART] Error message to display:", errorMessage);
      
      // If error is about no program assigned and user is advisor, show major selection modal
      const userType = localStorage.getItem("user_type");
      if (userType === 'advisor' && errorMessage.includes('no program assigned')) {
        setShowMajorSelectModal(true);
        setLoading(false);
        return;
      }
      
      setError(errorMessage);
      setLoading(false);
    }
  };
  
  const handleMajorSelection = (major: string) => {
    sessionStorage.setItem('advisor_temp_major', major);
    setTempSelectedMajor(major);
    setShowMajorSelectModal(false);
    setError(null);
    fetchFlowchartData();
  };
  
  const clearMajorSelection = () => {
    sessionStorage.removeItem('advisor_temp_major');
    setTempSelectedMajor('');
  };

  // Helper functions for spotlight effect (supports multiple nodes)
  const applySpotlight = (cy: cytoscape.Core, nodes: any[]) => {
    const spotlightNodes = new Set();
    
    // Add all selected nodes
    nodes.forEach(node => {
      spotlightNodes.add(node.id());
      
      // Get all connected edges and their nodes
      const connectedEdges = node.connectedEdges();
      connectedEdges.forEach((edge: any) => {
        spotlightNodes.add(edge.source().id());
        spotlightNodes.add(edge.target().id());
      });
    });
    
    // Apply dimmed to all nodes except spotlight ones
    cy.nodes().forEach((n: any) => {
      if (spotlightNodes.has(n.id())) {
        n.removeClass('dimmed');
        n.addClass('spotlight');
      } else {
        n.addClass('dimmed');
        n.removeClass('spotlight');
      }
    });
    
    // Dim edges not connected to spotlight nodes
    cy.edges().forEach((edge: any) => {
      const sourceId = edge.source().id();
      const targetId = edge.target().id();
      if (spotlightNodes.has(sourceId) && spotlightNodes.has(targetId)) {
        edge.removeClass('dimmed');
      } else {
        edge.addClass('dimmed');
      }
    });
  };
  
  const clearSpotlight = (cy: cytoscape.Core) => {
    cy.nodes().removeClass('dimmed spotlight');
    cy.edges().removeClass('dimmed');
  };

  useEffect(() => {
    if (!data || !cyRef.current) return;

    console.log("All courses from schedule:", data.courses);
    console.log("All transcript courses:", data.transcript);

    // Create transcript map for easy lookup
    const transcriptMap = new Map<string, TranscriptCourse>();
    
    // Handle transcript data (might be empty or not an array)
    const transcriptArray = Array.isArray(data.transcript) ? data.transcript : [];
    transcriptArray.forEach(course => {
      transcriptMap.set(course.course_code, course);
    });

    // Find unmatched courses (courses in transcript not in schedule)
    const scheduleCourses = new Set<string>();
    data.courses.forEach(course => {
      const code = (course.code || "").trim();
      const title = (course.title || "").trim();
      const titleLower = title.toLowerCase();
      
      // Skip placeholder courses (GEN Ed, electives)
      const isPlaceholder = !code || 
                            code.toLowerCase() === "gen ed" ||
                            titleLower.startsWith("free elective") ||
                            titleLower.startsWith("technical elective");
      
      if (!isPlaceholder && code) {
        // Add exact course code
        scheduleCourses.add(code);
        
        // Add OR options if present
        if (code.includes(" OR ")) {
          const options = code.split(" OR ").map(c => c.trim());
          options.forEach(opt => scheduleCourses.add(opt));
        }
      }
    });
    
    const unmatched: TranscriptCourse[] = [];
    transcriptArray.forEach(transcriptCourse => {
      // Exclude courses that are already mapped to placeholders
      const isMapped = Array.from(courseMapping.values()).includes(transcriptCourse.course_code);
      
      if (!scheduleCourses.has(transcriptCourse.course_code) && !isMapped) {
        unmatched.push(transcriptCourse);
      }
    });
    console.log("Schedule courses:", Array.from(scheduleCourses));
    console.log("Unmatched courses:", unmatched);
    setUnmatchedCourses(unmatched);

    // Build nodes and edges
    const elements: any[] = [];
    const processedCourses = new Set<string>();
    const courseIdMap = new Map<string, string>(); // Map original code to unique ID

    // Build year/semester mapping from transcript (like app.py's year_sem_mapping)
    // This maps course_code → (calculated_year, calculated_semester)
    const transcriptYearSemMapping = new Map<string, { year: string; semester: string }>();
    data.transcript.forEach((t: TranscriptCourse) => {
      if (t.calculated_year && t.calculated_semester) {
        transcriptYearSemMapping.set(t.course_code, {
          year: t.calculated_year,
          semester: t.calculated_semester
        });
      }
    });

    // Group courses by year and semester for positioning
    // Backend already updated year/semester based on term taken (like app.py's merge_status)
    // So we use the year/semester from courses directly
    const coursesByPosition = new Map<string, Course[]>();
    
    // First pass: generate uniqueIds for all courses to check mappings
    const tempCourseCodeCounter = new Map<string, number>();
    const courseToUniqueId = new Map<Course, string>();
    
    data.courses.forEach((course, idx) => {
      const courseCode = course.code || course.title || `unknown-${idx}`;
      const count = tempCourseCodeCounter.get(courseCode) || 0;
      tempCourseCodeCounter.set(courseCode, count + 1);
      const uniqueId = count > 0 ? `${courseCode}-${count}` : courseCode;
      courseToUniqueId.set(course, uniqueId);
    });
    
    data.courses.forEach(course => {
      const uniqueId = courseToUniqueId.get(course);
      
      // Check if this is a placeholder course that's been mapped
      const code = (course.code || "").trim();
      const title = (course.title || "").trim();
      const titleLower = title.toLowerCase();
      
      const isPlaceholder = !code || 
                            code.toLowerCase() === "gen ed" ||
                            titleLower.startsWith("free elective") ||
                            titleLower.startsWith("technical elective");
      
      const mappedCourseCode = uniqueId ? courseMapping.get(uniqueId) : undefined;
      
      let actualYear = course.year || 'Y0';
      let actualSemester = course.semester || 'S0';
      
      // If placeholder is mapped, use calculated year/semester from transcript
      if (isPlaceholder && mappedCourseCode) {
        const transcript = transcriptMap.get(mappedCourseCode);
        if (transcript?.calculated_year && transcript?.calculated_semester) {
          actualYear = transcript.calculated_year;
          actualSemester = transcript.calculated_semester;
        }
      }
      
      const posKey = `${actualYear}-${actualSemester}`;
      if (!coursesByPosition.has(posKey)) {
        coursesByPosition.set(posKey, []);
      }
      coursesByPosition.get(posKey)!.push(course);
    });

    // Layout configuration matching HTML template exactly
    const LEFT_MARGIN = 100;
    const TOP_MARGIN = 100;
    const NODE_WIDTH = 150;
    const NODE_HEIGHT = 70;
    const YEAR_ROW_SPACING = 450;
    const SEMESTER_COLUMN_SPACING = 800;
    const COURSE_HORIZONTAL_SPACING = 180;
    const COURSE_VERTICAL_SPACING = 100;
    const COURSES_PER_ROW = 4;

    // Grid structure: Each year is a row, each semester is a column within that row
    const yearStructure = [
      { year: 'Y1', semesters: ['S1', 'S2'], label: 'Y1' },
      { year: 'Y2', semesters: ['S1', 'S2', 'S3'], label: 'Y2' },
      { year: 'Y3', semesters: ['S1', 'S2', 'S3'], label: 'Y3' },
      { year: 'Y4', semesters: ['S1', 'S2'], label: 'Y4' },
      { year: 'Y5', semesters: ['S1', 'S2'], label: 'Y5' }  // Support Y5 for extended programs
    ];

    // Process courses in grid layout with 4 courses per row
    yearStructure.forEach((yearInfo, yearIndex) => {
      const baseYPos = TOP_MARGIN + (yearIndex * YEAR_ROW_SPACING);
      
      yearInfo.semesters.forEach((semester, semesterIndex) => {
        const posKey = `${yearInfo.year}-${semester}`;
        const courses = coursesByPosition.get(posKey) || [];
        
        // Skip this semester if there are no courses in it
        if (courses.length === 0) return;
        
        const baseXPos = LEFT_MARGIN + (semesterIndex * SEMESTER_COLUMN_SPACING);
        
        // Add semester label at top-left of each section
        const semesterLabel = semester === 'S3' ? `${yearInfo.year} Summer` : `${yearInfo.year}${semester}`;
        elements.push({
          data: {
            id: `label-${yearInfo.year}-${semester}`,
            label: semesterLabel,
            type: 'label'
          },
          style: {
            backgroundColor: 'transparent',
            borderWidth: 0,
            color: '#ffffff',
            fontWeight: 'bold',
            textValign: 'center',
            textHalign: 'center',
            shape: 'rectangle',
            width: '100px',
            height: '30px'
          },
          position: {
            x: baseXPos - 40,
            y: baseYPos - 70
          },
          locked: true,
          selectable: false,
          grabbable: false
        });
        
        // Arrange courses in 4-column grid within this semester section
        let gridIndex = 0; // Track actual position in grid
        courses.forEach((course, courseIndex) => {
          // Use the SAME unique ID from the first pass to avoid mismatches
          const uniqueId = courseToUniqueId.get(course);
          const courseCode = course.code || course.title || `unknown-${courseIndex}`;
          
          // Determine if this is a placeholder course (GEN Ed, electives, etc.)
          const code = (course.code || "").trim();
          const title = (course.title || "").trim();
          const titleLower = title.toLowerCase();
          
          const isPlaceholder = !code || 
                                code.toLowerCase() === "gen ed" ||
                                titleLower.startsWith("free elective") ||
                                titleLower.startsWith("technical elective");
          
          // Backend already added status and grade to course (like app.py's merge_status)
          let status = course.status || "not_taken";
          let grade = course.grade || undefined;
          let actualYear = course.year;
          let actualSemester = course.semester;
          
          // For placeholders, check if mapped to an actual course
          const mappedCourseCode = courseMapping.get(uniqueId);
          let actualDisplayLabel = isPlaceholder ? (title || courseCode) : courseCode;
          let actualTitle = title;
          
          if (isPlaceholder && mappedCourseCode) {
            // Placeholder is mapped - show the actual course code AND use its status/grade/year/semester
            actualDisplayLabel = mappedCourseCode;
            const transcript = transcriptMap.get(mappedCourseCode);
            actualTitle = transcript?.course_title || mappedCourseCode;
            // IMPORTANT: Use the transcript course's status, grade, AND calculated year/semester
            status = transcript?.status || "not_taken";
            grade = transcript?.grade || undefined;
            // Use calculated year/semester from term (if available)
            if (transcript?.calculated_year && transcript?.calculated_semester) {
              actualYear = transcript.calculated_year;
              actualSemester = transcript.calculated_semester;
            }
          }
          
          const displayLabel = actualDisplayLabel;
          
          // Calculate grid position (4 courses per row)
          // NOTE: Use actualYear and actualSemester (which may be from transcript for mapped placeholders)
          const row = Math.floor(gridIndex / COURSES_PER_ROW);
          const col = gridIndex % COURSES_PER_ROW;
          
          const xPos = baseXPos + (col * COURSE_HORIZONTAL_SPACING);
          const yPos = baseYPos + (row * COURSE_VERTICAL_SPACING);
          
          // ALL nodes have same background color (#2c3e50), only border changes
          const bgColor = "#2c3e50"; // Dark blue-gray for all nodes
          let borderColor = "#495057"; // Default gray border
          let borderWidth = 2;
          
          // Only border color and width change based on status
          if (status === "completed") {
            borderColor = "#10b981"; // green
            borderWidth = 4;
          } else if (status === "in_progress") {
            borderColor = "#ffd700"; // yellow/gold
            borderWidth = 4;
          } else if (status === "failed") {
            borderColor = "#ef4444"; // red
            borderWidth = 4;
          }

          elements.push({
            data: {
              id: uniqueId,
              label: displayLabel,
              originalCode: courseCode,
              title: actualTitle,
              credits: course.credits,
              status: status,
              grade: grade,  // Backend already added grade to course
              isPlaceholder: isPlaceholder,
              prerequisites: course.prerequisites,
              corequisites: course.corequisites,
              // Store actual position (may be from transcript for mapped placeholders)
              actualYear: actualYear,
              actualSemester: actualSemester
            },
            style: {
              backgroundColor: bgColor,
              borderColor: borderColor,
              borderWidth: borderWidth
            },
            position: {
              x: xPos,
              y: yPos
            }
          });

          processedCourses.add(uniqueId);
          // Map original course code to unique ID for edge creation
          if (course.code) {
            courseIdMap.set(course.code, uniqueId);
          }
          
          gridIndex++; // Increment grid position for next course
        });
      });
    });

    // Add edges for prerequisites (with duplicate prevention)
    const processedPrereqPairs = new Set<string>();
    
    data.courses.forEach(course => {
      // Get the unique ID for this course
      const targetId = courseIdMap.get(course.code) || course.code;
      
      if (course.prerequisites && course.prerequisites.length > 0) {
        course.prerequisites.forEach(prereq => {
          // Handle different prerequisite formats
          if (typeof prereq === 'string') {
            // Simple prerequisite - get unique ID for source
            const sourceId = courseIdMap.get(prereq) || prereq;
            const pairKey = `${sourceId}-${targetId}`;
            if (processedCourses.has(sourceId) && processedCourses.has(targetId) && !processedPrereqPairs.has(pairKey)) {
              processedPrereqPairs.add(pairKey);
              elements.push({
                data: {
                  id: pairKey,
                  source: sourceId,
                  target: targetId,
                  type: 'prerequisite'
                }
              });
            }
          } else if (Array.isArray(prereq)) {
            // OR prerequisite (nested array)
            prereq.forEach(p => {
              if (typeof p === 'string') {
                const sourceId = courseIdMap.get(p) || p;
                const pairKey = `${sourceId}-${targetId}`;
                if (processedCourses.has(sourceId) && processedCourses.has(targetId) && !processedPrereqPairs.has(pairKey)) {
                  processedPrereqPairs.add(pairKey);
                  elements.push({
                    data: {
                      id: pairKey,
                      source: sourceId,
                      target: targetId,
                      type: 'prerequisite-or'
                    }
                  });
                }
              } else if (Array.isArray(p)) {
                // AND prerequisite within OR
                p.forEach((andP: string) => {
                  const sourceId = courseIdMap.get(andP) || andP;
                  const pairKey = `${sourceId}-${targetId}`;
                  if (processedCourses.has(sourceId) && processedCourses.has(targetId) && !processedPrereqPairs.has(pairKey)) {
                    processedPrereqPairs.add(pairKey);
                    elements.push({
                      data: {
                        id: pairKey,
                        source: sourceId,
                        target: targetId,
                        type: 'prerequisite-and'
                      }
                    });
                  }
                });
              }
            });
          }
        });
      }

      // Add edges for corequisites (with duplicate prevention)
      if (course.corequisites && course.corequisites.length > 0) {
        course.corequisites.forEach((coreq: any) => {
          const coreqCode = typeof coreq === 'string' ? coreq : coreq.code;
          const sourceId = courseIdMap.get(coreqCode) || coreqCode;
          const pairKey = `${targetId}-${sourceId}-coreq`;
          if (processedCourses.has(targetId) && processedCourses.has(sourceId) && !processedPrereqPairs.has(pairKey)) {
            processedPrereqPairs.add(pairKey);
            elements.push({
              data: {
                id: pairKey,
                source: targetId,
                target: sourceId,
                type: 'corequisite'
              }
            });
          }
        });
      }
    });

    // Initialize Cytoscape
    const cy = cytoscape({
      container: cyRef.current,
      elements: elements,
      style: [
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'text-valign': 'center',
            'text-halign': 'center',
            'width': '150px',
            'height': '70px',
            'font-size': '16px',
            'font-weight': 'bold',
            'color': '#ffffff',
            'text-wrap': 'wrap',
            'text-max-width': '140px',
            'shape': 'roundrectangle',
            'text-outline-width': 0,
            'padding': '5px'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#ffffff',
            'target-arrow-color': '#ffffff',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'arrow-scale': 1.2,
            'opacity': 0,  // Hidden by default
            'visibility': 'hidden'
          }
        },
        {
          selector: 'edge.visible',
          style: {
            'opacity': 0.7,
            'visibility': 'visible'
          }
        },
        {
          selector: 'edge[type="corequisite"]',
          style: {
            'line-color': '#00bfff',
            'target-arrow-color': '#00bfff',
            'line-style': 'dashed',
            'width': 2.5
          }
        },
        {
          selector: 'edge[type="prerequisite-or"]',
          style: {
            'line-color': '#ffffff',
            'target-arrow-color': '#ffffff'
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 5,
            'border-color': '#fbbf24'
          }
        },
        {
          selector: 'node[type="label"]',
          style: {
            'background-color': 'transparent',
            'background-opacity': 0,
            'border-width': 0,
            'font-size': '24px',
            'font-weight': 'bold',
            'color': '#ffffff',
            'text-outline-width': 0
          }
        }
      ],
      layout: {
        name: 'preset',
        padding: 50
      },
      minZoom: 0.3,
      maxZoom: 2,
      autoungrabify: true,
      autounselectify: false,
      boxSelectionEnabled: false,
      userZoomingEnabled: true,
      userPanningEnabled: false,
      panningEnabled: false,
      wheelSensitivity: 0.2
    });

    cyInstance.current = cy;
    
    // Update zoom value on zoom events
    cy.on('zoom', () => {
      const zoom = cy.zoom();
      setCurrentZoom(Math.round(zoom * 10) / 10);
      
      // Keep tooltip fixed on right side for selected courses (no update needed on zoom)
    });

    // No need to update tooltip position on pan for selected courses (stays fixed on right)
    cy.on('pan', () => {
      // Tooltip stays fixed on right side for selected courses
    });

    // Hover to show tooltip (not locked)
    let hoveredNode: any = null;
    let tooltipLocked = false;
    
    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      
      // Skip label nodes
      if (node.data('type') === 'label') return;
      
      hoveredNode = node;
      
      if (!tooltipLocked) {
        const nodeData = node.data();
        setTooltipContent([nodeData]);
        
        // Get node position in viewport coordinates
        const renderedPos = node.renderedPosition();
        const container = cy.container();
        const containerRect = container?.getBoundingClientRect();
        
        if (containerRect) {
          // Convert canvas coordinates to viewport coordinates
          const viewportX = containerRect.left + renderedPos.x;
          const viewportY = containerRect.top + renderedPos.y;
          
          const tooltipWidth = 250;
          const tooltipHeight = 300;
          const viewportWidth = window.innerWidth;
          const viewportHeight = window.innerHeight;
          
          let tooltipX = viewportX + 85; // Close to right of course
          let tooltipY = viewportY - 50;
          
          // Check right edge - if tooltip goes off screen, position to left of course
          if (tooltipX + tooltipWidth > viewportWidth) {
            tooltipX = viewportX - tooltipWidth - 10;
          }
          
          // Check bottom edge
          if (tooltipY + tooltipHeight > viewportHeight) {
            tooltipY = viewportHeight - tooltipHeight - 20;
          }
          
          // Check top edge (keep below header)
          if (tooltipY < 140) {
            tooltipY = 140;
          }
          
          setTooltipPosition({ x: tooltipX, y: tooltipY });
        }
        
        // Show arrows for this node
        const connectedEdges = node.connectedEdges();
        connectedEdges.addClass('visible');
        
        // Apply spotlight
        applySpotlight(cy, [node]);
      }
    });
    
    cy.on('mouseout', 'node', (evt) => {
      hoveredNode = null;
      
      if (!tooltipLocked) {
        setTimeout(() => {
          if (!hoveredNode && !tooltipLocked) {
            setTooltipContent([]);
            cy.edges().removeClass('visible');
            clearSpotlight(cy);
          }
        }, 50);
      }
    });

    // Click to lock tooltip and spotlight (with Ctrl multi-select support)
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      
      // Skip label nodes
      if (node.data('type') === 'label') return;
      
      const nodeId = node.id();
      const ctrlPressed = evt.originalEvent.ctrlKey || evt.originalEvent.metaKey;
      
      if (ctrlPressed) {
        // Multi-select mode
        if (selectedNodesRef.current.has(nodeId)) {
          selectedNodesRef.current.delete(nodeId);
        } else {
          selectedNodesRef.current.add(nodeId);
        }
      } else {
        // Single select mode
        selectedNodesRef.current.clear();
        selectedNodesRef.current.add(nodeId);
      }
      
      tooltipLocked = selectedNodesRef.current.size > 0;
      setSelectedCourses(Array.from(selectedNodesRef.current));
      
      if (selectedNodesRef.current.size > 0) {
        const selectedNodes = Array.from(selectedNodesRef.current).map(id => cy.getElementById(id));
        const tooltipData = selectedNodes.map(n => n.data());
        setTooltipContent(tooltipData);
        
        // Position tooltip on right side of visible viewport (not canvas)
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        // Calculate dynamic top position to ensure tooltip fits in viewport
        // Leave space for header (120px) and some bottom padding (20px)
        const availableHeight = viewportHeight - 140;
        const tooltipY = 120; // Start below header
        
        setTooltipPosition({ x: viewportWidth - 260, y: tooltipY });
        
        // Show arrows for all selected nodes
        cy.edges().removeClass('visible');
        selectedNodes.forEach(n => {
          const connectedEdges = n.connectedEdges();
          connectedEdges.addClass('visible');
        });
        
        // Apply spotlight
        clearSpotlight(cy);
        applySpotlight(cy, selectedNodes);
      } else {
        setTooltipContent([]);
        cy.edges().removeClass('visible');
        clearSpotlight(cy);
      }
    });

    // Click background to unlock and clear
    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        selectedNodesRef.current.clear();
        tooltipLocked = false;
        setSelectedCourses([]);
        setTooltipContent([]);
        cy.edges().removeClass('visible');
        clearSpotlight(cy);
      }
    });

    // Add custom styles for spotlight effect
    cy.style().selector('.spotlight').style({
      'opacity': 1,
      'z-index': 999
    }).update();
    
    cy.style().selector('.dimmed').style({
      'opacity': 0.25,
      'z-index': 1
    }).update();
    
    cy.style().selector('edge.dimmed').style({
      'opacity': 0.25
    }).update();
    
    cy.style().selector('.highlighted').style({
      'opacity': 1
    }).update();

    return () => {
      if (cyInstance.current) {
        cyInstance.current.destroy();
      }
    };
  }, [data, courseMapping]);

  const handleZoomChange = (value: number) => {
    if (cyInstance.current) {
      cyInstance.current.zoom(value);
      setCurrentZoom(value);
    }
  };

  const handleFitView = () => {
    if (cyInstance.current) {
      cyInstance.current.fit(undefined, 50);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <span className="ml-3 text-lg">Loading course flowchart...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-red-500 text-lg">{error}</p>
          <Button onClick={fetchFlowchartData} className="mt-4">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen overflow-hidden" style={{
      background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)'
    }}>
      {/* Header */}
      <div className="bg-black/30 p-5 text-center border-b-[3px] border-white/20 relative">
        {/* Unmatched Courses Button - Top Left */}
        {unmatchedCourses.length > 0 && (
          <Button
            className="absolute left-5 top-14 px-4 py-2 text-sm font-bold bg-blue-600/90 hover:bg-blue-600 transition-all duration-300 border-none shadow-lg hover:-translate-y-0.5 hover:shadow-xl"
            onClick={() => setShowUnmatchedModal(true)}
          >
            Unmatched Courses ({unmatchedCourses.length})
          </Button>
        )}
        
        {/* Major Selection Indicator for Advisors */}
        {tempSelectedMajor && localStorage.getItem("user_type") === 'advisor' && (
          <Button
            className="absolute left-5 top-3 px-2 py-1 text-xs bg-purple-600/80 hover:bg-purple-600 transition-all duration-300 border-none shadow-md"
            onClick={() => setShowMajorSelectModal(true)}
            title={`Viewing: ${MAJOR_NAMES[tempSelectedMajor]} — click to change`}
          >
            📚 {tempSelectedMajor}
          </Button>
        )}
        
        <h1 className="text-3xl font-bold text-white mb-1">
          {data?.major ? 
            `${MAJOR_NAMES[data.major] || data.major} - Academic Flow Chart` : 
            'Academic Flow Chart'
          }
        </h1>
        <p className="text-lg text-white/90">
          Total Credits: {data?.courses?.reduce((sum, c) => sum + (c.credits || 0), 0) || 0} | Total Courses: {data?.courses?.length || 0}
        </p>
      </div>

      {/* Toggle Buttons - Top Right */}
      <div className="fixed top-[60px] right-5 z-[1001] flex gap-3">
        <Button 
          className={`px-4 py-2 text-sm font-bold transition-all duration-300 border-none shadow-lg ${
            showLegend 
              ? 'bg-green-600/90 hover:bg-green-600 hover:-translate-y-0.5 hover:shadow-xl' 
              : 'bg-blue-600/90 hover:bg-blue-600 hover:-translate-y-0.5 hover:shadow-xl'
          }`}
          onClick={() => setShowLegend(!showLegend)}
        >
          Legend
        </Button>
        <Button 
          className={`px-4 py-2 text-sm font-bold transition-all duration-300 border-none shadow-lg ${
            showZoomControls 
              ? 'bg-green-600/90 hover:bg-green-600 hover:-translate-y-0.5 hover:shadow-xl' 
              : 'bg-blue-600/90 hover:bg-blue-600 hover:-translate-y-0.5 hover:shadow-xl'
          }`}
          onClick={() => setShowZoomControls(!showZoomControls)}
        >
          Zoom
        </Button>
      </div>

      {/* Cytoscape Container with fixed size for scrolling */}
      <div className="overflow-auto" style={{ 
        height: 'calc(100vh - 110px)',
        width: '100%'
      }}>
        <div 
          ref={cyRef} 
          style={{
            width: '100%',
            height: '2550px',  // Increased to accommodate Y5
            minWidth: '2600px',
            position: 'relative',
            background: '#1a1a2e',
            transformOrigin: 'top left'
          }} 
        />
      </div>

      {/* Zoom Controls - Bottom Right (toggleable) */}
      {showZoomControls && (
        <div className="fixed bottom-20 right-8 z-[1000] bg-[#0d47a1]/95 p-2 rounded-lg shadow-2xl border-2 border-[#64b5f6]/60">
          <h3 className="mb-3 text-lg text-white">
            Zoom: <span className="text-[#90caf9] font-bold">{currentZoom.toFixed(1)}x</span>
          </h3>
          <input 
            type="range" 
            min="0.3" 
            max="2" 
            step="0.1" 
            value={currentZoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            className="w-[150px] h-1 bg-[#42a5f5]/30 rounded-md outline-none cursor-pointer appearance-none
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:h-[18px] 
              [&::-webkit-slider-thumb]:bg-[#42a5f5] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer
              [&::-webkit-slider-thumb]:shadow-md
              [&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:h-[18px] [&::-moz-range-thumb]:bg-[#42a5f5] 
              [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:border-none
              [&::-moz-range-thumb]:shadow-md"
          />
        </div>
      )}

      {/* Legend - Top Right below buttons (toggleable) */}
      {showLegend && (
        <div className="fixed top-[120px] right-8 z-[1000] bg-[#0d47a1]/95 p-3 rounded-lg max-w-[160px] border-2 border-[#64b5f6]/60 text-[0.85em]">
          <h4 className="mb-2 text-[0.95em] text-[#90caf9] font-semibold">Course Status</h4>
          <div className="space-y-1.5">
            <div className="flex items-center">
              <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#10b981] mr-2 flex-shrink-0" />
              <span className="text-white text-[0.9em]">Completed</span>
            </div>
            <div className="flex items-center">
              <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#ffd700] mr-2 flex-shrink-0" />
              <span className="text-white text-[0.9em]">In Progress</span>
            </div>
            <div className="flex items-center">
              <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#ef4444] mr-2 flex-shrink-0" />
              <span className="text-white text-[0.9em]">Failed</span>
            </div>
            <div className="flex items-center">
              <div className="w-6 h-4 rounded bg-[#2c3e50] border-2 border-[#495057] mr-2 flex-shrink-0" />
              <span className="text-white text-[0.9em]">Pending</span>
            </div>
          </div>
          
          <h4 className="mb-2 mt-3 text-[0.95em] text-[#90caf9] font-semibold border-t border-white/20 pt-2">Arrows</h4>
          <div className="space-y-1.5">
            <div className="flex items-center">
              <div className="w-6 flex-shrink-0 mr-2">
                <svg width="24" height="12" viewBox="0 0 24 12">
                  <line x1="0" y1="6" x2="20" y2="6" stroke="#ffffff" strokeWidth="2"/>
                  <polygon points="20,6 16,3 17,6 16,9" fill="#ffffff"/>
                </svg>
              </div>
              <span className="text-white text-[0.9em]">Prerequisite</span>
            </div>
            <div className="flex items-center">
              <div className="w-6 flex-shrink-0 mr-2">
                <svg width="24" height="12" viewBox="0 0 24 12">
                  <line x1="0" y1="6" x2="20" y2="6" stroke="#00bfff" strokeWidth="2" strokeDasharray="3,2"/>
                  <polygon points="20,6 16,3 17,6 16,9" fill="#00bfff"/>
                </svg>
              </div>
              <span className="text-white text-[0.9em]">Corequisite</span>
            </div>
          </div>
        </div>
      )}

      {/* Tooltip */}
      {tooltipContent.length > 0 && (
        <div 
          className="fixed z-[10000] bg-[#0d47a1]/98 text-white p-4 rounded-lg border-2 border-[#64b5f6]/80 w-[220px] shadow-2xl flex flex-col"
          style={{ 
            left: `${tooltipPosition.x}px`, 
            top: `${tooltipPosition.y}px`,
            maxHeight: 'calc(100vh - 140px)' // Dynamic height based on viewport
          }}
        >
          {/* Scrollable content area */}
          <div className="overflow-y-auto flex-1">
            {tooltipContent.map((course, idx) => (
            <div key={idx} className={idx > 0 ? "mt-4 pt-4 border-t border-white/30" : ""}>
              <h3 className="m-0 mb-2.5 text-[#90caf9] text-lg">{course.label}</h3>
              <p className="my-1.5 text-[0.95em]"><strong>{course.title}</strong></p>
              <p className="my-1.5 text-[0.95em]">Credits: {course.credits || 3}</p>
              <div 
                className="inline-block px-2 py-1 rounded text-[0.85em] mt-1.5"
                style={{
                  backgroundColor: 
                    course.status === "completed" ? "#10b981" :
                    course.status === "in_progress" ? "#ffd700" :
                    course.status === "failed" ? "#ef4444" : "#6c757d",
                  color: "#fff"
                }}
              >
                {course.status?.replace('_', ' ').toUpperCase()}
              </div>
              
              {course.grade && (
                <p className="my-1.5 text-[0.95em]"><strong>Grade:</strong> {course.grade}</p>
              )}
              
              {course.prerequisites && course.prerequisites.length > 0 && (
                <div className="mt-2 pt-2 border-t border-white/30">
                  <strong className="text-[0.9em]">Prerequisites:</strong>
                  <ul className="list-disc list-inside ml-2 text-xs mt-1">
                    {course.prerequisites.map((prereq: any, idx: number) => (
                      <li key={idx}>
                        {typeof prereq === 'string' 
                          ? prereq 
                          : Array.isArray(prereq) 
                            ? `(${prereq.join(' AND ')})`
                            : JSON.stringify(prereq)
                        }
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {course.corequisites && course.corequisites.length > 0 && (
                <div className="mt-2">
                  <strong className="text-[0.9em]">Corequisites:</strong>
                  <ul className="list-disc list-inside ml-2 text-xs mt-1">
                    {course.corequisites.map((coreq: any, idx: number) => (
                      <li key={idx}>{coreq.code || coreq}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
          </div>
        </div>
      )}

      {/* Unmatched Courses Modal */}
      {/* Major Selection Modal for Advisors */}
      {showMajorSelectModal && (
        <div className="fixed inset-0 bg-black/70 z-[20000] flex items-center justify-center p-4">
          <div className="bg-[#1e3c72] rounded-lg shadow-2xl max-w-md w-full overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#0d47a1] p-6 border-b-2 border-white/20">
              <h2 className="text-2xl font-bold text-white mb-2">Select Student's Major</h2>
              <p className="text-white/80 text-sm">
                This student doesn't have a program assigned. Please select which major's flowchart to view:
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              <div className="space-y-3">
                {Object.entries(MAJOR_NAMES).map(([code, name]) => (
                  <Button
                    key={code}
                    className="w-full py-4 text-left justify-start text-lg font-semibold bg-blue-600/90 hover:bg-blue-600 transition-all duration-300 border-none shadow-lg hover:-translate-y-0.5 hover:shadow-xl"
                    onClick={() => handleMajorSelection(code)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
              
              <p className="text-white/60 text-xs mt-6 text-center">
                This selection is temporary and will be cleared when you reset or switch students
              </p>
            </div>
          </div>
        </div>
      )}

      {showUnmatchedModal && (
        <div className="fixed inset-0 bg-black/70 z-[20000] flex items-center justify-center p-4">
          <div className="bg-[#1e3c72] rounded-lg shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="bg-[#0d47a1] p-4 border-b-2 border-white/20">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-white">Unmatched Courses</h2>
                <Button
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 text-sm"
                  onClick={() => setShowUnmatchedModal(false)}
                >
                  Close
                </Button>
              </div>
              <p className="text-white/80 text-sm mt-2">
                These courses from your transcript don't match any courses in the schedule. 
                Assign them to the appropriate category below.
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto flex-1">
              {unmatchedCourses.map((course, idx) => {
                return (
                  <div key={idx} className="bg-[#2a5298]/50 p-4 rounded-lg mb-3 border border-white/20">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h3 className="text-white font-bold text-lg">
                          {course.course_code}
                          {course.course_title && (
                            <span className="text-white/80 font-normal ml-2">- {course.course_title}</span>
                          )}
                        </h3>
                      <div className="mt-2">
                        <span 
                          className="inline-block px-2 py-1 rounded text-xs"
                          style={{
                            backgroundColor: 
                              course.status === "completed" ? "#10b981" :
                              course.status === "in_progress" ? "#ffd700" :
                              course.status === "failed" ? "#ef4444" : "#6c757d",
                            color: "#fff"
                          }}
                        >
                          {course.status?.replace('_', ' ').toUpperCase()}
                        </span>
                        {course.grade && (
                          <span className="ml-2 text-white/90 text-sm">Grade: {course.grade}</span>
                        )}
                        {course.term && (
                          <span className="ml-2 text-white/70 text-sm">Term: {course.term}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-3">
                    <label className="text-white/90 text-sm font-semibold mb-2 block">
                      Assign to category:
                    </label>
                    <select
                      className="w-full bg-[#0d47a1] text-white p-2 rounded border border-white/30 focus:outline-none focus:border-white/60"
                      value={Array.from(courseMapping.entries()).find(([_, code]) => code === course.course_code)?.[0] || ""}
                      onChange={(e) => {
                        const newMapping = new Map(courseMapping);
                        
                        // Remove any existing mapping for this transcript course
                        for (const [key, value] of newMapping.entries()) {
                          if (value === course.course_code) {
                            newMapping.delete(key);
                          }
                        }
                        
                        // Add new mapping if a category was selected
                        if (e.target.value) {
                          newMapping.set(e.target.value, course.course_code);
                        }
                        
                        setCourseMapping(newMapping);
                      }}
                    >
                      <option value="">-- Select Category --</option>
                      {(() => {
                        // Filter for placeholder courses based on schedule file structure
                        const placeholderCourses = data?.courses?.filter(c => {
                          const code = (c.code || "").trim();
                          const title = (c.title || "").trim();
                          
                          // Empty code
                          if (!code) return true;
                          
                          // Exact match for "GEN Ed" (case insensitive)
                          if (code.toLowerCase() === "gen ed") return true;
                          
                          // Check if title starts with elective patterns
                          const titleLower = title.toLowerCase();
                          if (titleLower.startsWith("free elective")) return true;
                          if (titleLower.startsWith("technical elective")) return true;
                          
                          return false;
                        }) || [];
                        
                        console.log("Placeholder courses found:", placeholderCourses);
                        console.log("Placeholder course details:", placeholderCourses.map(c => ({ 
                          code: c.code, 
                          title: c.title, 
                          year: c.year, 
                          semester: c.semester 
                        })));
                        
                        const courseCodeCounter = new Map<string, number>();
                        
                        return placeholderCourses.map((c, i) => {
                          const courseCode = c.code || c.title || `unknown-${i}`;
                          const count = courseCodeCounter.get(courseCode) || 0;
                          courseCodeCounter.set(courseCode, count + 1);
                          const uniqueId = count > 0 ? `${courseCode}-${count}` : courseCode;
                          
                          console.log(`Processing: code="${c.code}", title="${c.title}", uniqueId="${uniqueId}"`);
                          
                          // Display the title if it's a placeholder, otherwise show code
                          const displayLabel = c.title || courseCode;
                          
                          return (
                            <option key={uniqueId} value={uniqueId}>
                              {displayLabel} ({c.year} {c.semester})
                            </option>
                          );
                        });
                      })()}
                    </select>
                  </div>
                </div>
              );
              })}
            </div>

            {/* Modal Footer with Save Button */}
            <div className="bg-[#0d47a1] p-4 border-t-2 border-white/20 flex justify-end gap-3">
              <Button
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2"
                onClick={() => {
                  setCourseMapping(new Map());
                  setShowUnmatchedModal(false);
                }}
              >
                Cancel
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 font-semibold"
                onClick={async () => {
                  try {
                    console.log("Saving course mappings:", Object.fromEntries(courseMapping));
                    
                    // Save mappings to backend
                    const token = localStorage.getItem("access_token");
                    const userType = localStorage.getItem("user_type");
                    const currentStudentId = localStorage.getItem("current_student_id");
                    const postBody: Record<string, unknown> = { mappings: Object.fromEntries(courseMapping) };
                    if (userType === 'advisor' && currentStudentId) {
                      postBody.student_id = currentStudentId;
                    }
                    await axios.post(
                      "http://localhost:8000/api/flowchart/mappings/",
                      postBody,
                      { headers: { Authorization: `Bearer ${token}` } }
                    );
                    
                    // Remove assigned courses from unmatched list
                    const assignedCodes = new Set(courseMapping.values());
                    setUnmatchedCourses(prev => prev.filter(c => !assignedCodes.has(c.course_code)));
                    
                    // Close modal
                    setShowUnmatchedModal(false);
                    
                    // Refresh flowchart to show new positions
                    await fetchFlowchartData();
                  } catch (error) {
                    console.error("Error saving course mappings:", error);
                    alert("Failed to save course mappings. Please try again.");
                  }
                }}
              >
                Save Assignments
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseFlow;