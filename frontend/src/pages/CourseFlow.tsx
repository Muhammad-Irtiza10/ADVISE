import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ZoomIn, ZoomOut, Maximize2, Info } from "lucide-react";
import cytoscape from "cytoscape";
import axios from "axios";

interface Course {
  code: string;
  title: string;
  credits: number;
  year: string;
  semester: string;
  prerequisites: any[];
  corequisites: any[];
}

interface TranscriptCourse {
  course_code: string;
  status: string;
  grade?: string;
}

interface FlowchartData {
  transcript: TranscriptCourse[];
  courses: Course[];
}

const CourseFlow = () => {
  const cyRef = useRef<HTMLDivElement>(null);
  const cyInstance = useRef<cytoscape.Core | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FlowchartData | null>(null);
  const [showLegend, setShowLegend] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [tooltipContent, setTooltipContent] = useState<any>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    fetchFlowchartData();
  }, []);

  const fetchFlowchartData = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const response = await axios.get<FlowchartData>("http://localhost:8000/api/flowchart/", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setData(response.data);
      setLoading(false);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to load flowchart data");
      setLoading(false);
    }
  };

  // Helper functions for spotlight effect
  const applySpotlight = (cy: cytoscape.Core, node: any) => {
    const spotlightNodes = new Set();
    
    // Add the selected node
    spotlightNodes.add(node.id());
    
    // Get all connected edges and their nodes
    const connectedEdges = node.connectedEdges();
    connectedEdges.forEach((edge: any) => {
      spotlightNodes.add(edge.source().id());
      spotlightNodes.add(edge.target().id());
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

    // Create transcript map for easy lookup
    const transcriptMap = new Map<string, TranscriptCourse>();
    
    // Handle transcript data (might be empty or not an array)
    const transcriptArray = Array.isArray(data.transcript) ? data.transcript : [];
    transcriptArray.forEach(course => {
      transcriptMap.set(course.course_code, course);
    });

    // Build nodes and edges
    const elements: any[] = [];
    const processedCourses = new Set<string>();

    // Group courses by year and semester for positioning
    const coursesByPosition = new Map<string, Course[]>();
    
    data.courses.forEach(course => {
      const year = course.year || 'Y0';
      const semester = course.semester || 'S0';
      const posKey = `${year}-${semester}`;
      if (!coursesByPosition.has(posKey)) {
        coursesByPosition.set(posKey, []);
      }
      coursesByPosition.get(posKey)!.push(course);
    });

    // Grid layout configuration
    const startX = 150;
    const startY = 150;
    const yearSpacing = 350;  // Horizontal spacing between years
    const semesterSpacing = 300;  // Vertical spacing between semesters
    const courseSpacing = 90;  // Vertical spacing between courses in same cell
    const courseWidth = 120;
    const courseHeight = 70;

    // Create a grid: Years (Y1, Y2, Y3, Y4) as columns, Semesters (S1, S2, S3) as rows
    const yearOrder = ['Y1', 'Y2', 'Y3', 'Y4'];
    const semesterOrder = ['S1', 'S2', 'S3'];

    // Add year labels as special nodes
    yearOrder.forEach((year, yearIndex) => {
      elements.push({
        data: {
          id: `label-${year}`,
          label: `Year ${yearIndex + 1}`,
          type: 'label'
        },
        style: {
          backgroundColor: 'transparent',
          borderWidth: 0,
          color: '#64748b',
          fontSize: '16px',
          fontWeight: 'bold',
          textValign: 'center',
          textHalign: 'center',
          shape: 'rectangle'
        },
        position: {
          x: startX + (yearIndex * yearSpacing),
          y: startY - 80
        },
        locked: true,
        selectable: false,
        grabbable: false
      });
    });

    // Add semester labels
    semesterOrder.forEach((semester, semesterIndex) => {
      const semesterName = semester === 'S1' ? 'Fall' : semester === 'S2' ? 'Spring' : 'Summer';
      elements.push({
        data: {
          id: `label-${semester}`,
          label: semesterName,
          type: 'label'
        },
        style: {
          backgroundColor: 'transparent',
          borderWidth: 0,
          color: '#64748b',
          fontSize: '14px',
          fontWeight: 'bold',
          textValign: 'center',
          textHalign: 'right',
          shape: 'rectangle'
        },
        position: {
          x: startX - 100,
          y: startY + (semesterIndex * semesterSpacing)
        },
        locked: true,
        selectable: false,
        grabbable: false
      });
    });

    coursesByPosition.forEach((courses, posKey) => {
      const [year, semester] = posKey.split('-');
      
      // Get grid position
      const yearIndex = yearOrder.indexOf(year);
      const semesterIndex = semesterOrder.indexOf(semester);
      
      if (yearIndex === -1 || semesterIndex === -1) return; // Skip invalid positions
      
      const baseX = startX + (yearIndex * yearSpacing);
      const baseY = startY + (semesterIndex * semesterSpacing);
      
      courses.forEach((course, index) => {
        const transcript = transcriptMap.get(course.code);
        const status = transcript?.status || "not_taken";
        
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
            id: course.code,
            label: course.code,
            title: course.title,
            credits: course.credits,
            status: status,
            prerequisites: course.prerequisites,
            corequisites: course.corequisites
          },
          style: {
            backgroundColor: bgColor,
            borderColor: borderColor,
            borderWidth: borderWidth
          },
          position: {
            x: baseX,
            y: baseY + (index * courseSpacing)
          }
        });

        processedCourses.add(course.code);
      });
    });

    // Add edges for prerequisites
    data.courses.forEach(course => {
      if (course.prerequisites && course.prerequisites.length > 0) {
        course.prerequisites.forEach(prereq => {
          // Handle different prerequisite formats
          if (typeof prereq === 'string') {
            // Simple prerequisite
            if (processedCourses.has(prereq)) {
              elements.push({
                data: {
                  id: `${prereq}-${course.code}`,
                  source: prereq,
                  target: course.code,
                  type: 'prerequisite'
                }
              });
            }
          } else if (Array.isArray(prereq)) {
            // OR prerequisite (nested array)
            prereq.forEach(p => {
              if (typeof p === 'string' && processedCourses.has(p)) {
                elements.push({
                  data: {
                    id: `${p}-${course.code}`,
                    source: p,
                    target: course.code,
                    type: 'prerequisite-or'
                  }
                });
              } else if (Array.isArray(p)) {
                // AND prerequisite within OR
                p.forEach((andP: string) => {
                  if (processedCourses.has(andP)) {
                    elements.push({
                      data: {
                        id: `${andP}-${course.code}`,
                        source: andP,
                        target: course.code,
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

      // Add edges for corequisites
      if (course.corequisites && course.corequisites.length > 0) {
        course.corequisites.forEach((coreq: any) => {
          const coreqCode = typeof coreq === 'string' ? coreq : coreq.code;
          if (processedCourses.has(coreqCode)) {
            elements.push({
              data: {
                id: `${course.code}-${coreqCode}-coreq`,
                source: course.code,
                target: coreqCode,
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
            'width': '100px',
            'height': '70px',
            'font-size': '12px',
            'font-weight': 'bold',
            'color': '#ffffff',
            'text-wrap': 'wrap',
            'text-max-width': '90px',
            'shape': 'roundrectangle'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#6c757d',
            'target-arrow-color': '#6c757d',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'arrow-scale': 1.2,
            'opacity': 0  // Hidden by default
          }
        },
        {
          selector: 'edge.visible',
          style: {
            'opacity': 0.7  // Visible when class is added
          }
        },
        {
          selector: 'edge[type="corequisite"]',
          style: {
            'line-color': '#f59e0b',
            'target-arrow-color': '#f59e0b',
            'line-style': 'dashed',
            'width': 2.5
          }
        },
        {
          selector: 'edge[type="prerequisite-or"]',
          style: {
            'line-color': '#8b5cf6',
            'target-arrow-color': '#8b5cf6'
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 5,
            'border-color': '#fbbf24'
          }
        }
      ],
      layout: {
        name: 'preset'
      },
      minZoom: 0.3,
      maxZoom: 2
    });

    cyInstance.current = cy;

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
        setTooltipContent(nodeData);
        
        const renderedPos = node.renderedPosition();
        setTooltipPosition({ x: renderedPos.x + 70, y: renderedPos.y - 30 });
        
        // Show arrows for this node
        const connectedEdges = node.connectedEdges();
        connectedEdges.addClass('visible');
        
        // Apply spotlight
        applySpotlight(cy, node);
      }
    });
    
    cy.on('mouseout', 'node', (evt) => {
      hoveredNode = null;
      
      if (!tooltipLocked) {
        setTimeout(() => {
          if (!hoveredNode && !tooltipLocked) {
            setTooltipContent(null);
            cy.edges().removeClass('visible');
            clearSpotlight(cy);
          }
        }, 50);
      }
    });

    // Click to lock tooltip and spotlight
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      
      // Skip label nodes
      if (node.data('type') === 'label') return;
      
      const nodeData = node.data();
      
      tooltipLocked = true;
      setSelectedCourse(nodeData.id);
      setTooltipContent(nodeData);
      
      const renderedPos = node.renderedPosition();
      setTooltipPosition({ x: renderedPos.x + 70, y: renderedPos.y - 30 });

      // Show arrows for connected edges
      cy.edges().removeClass('visible');
      const connectedEdges = node.connectedEdges();
      connectedEdges.addClass('visible');
      
      // Apply spotlight
      clearSpotlight(cy);
      applySpotlight(cy, node);
    });

    // Click background to unlock and clear
    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        tooltipLocked = false;
        setSelectedCourse(null);
        setTooltipContent(null);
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
      'opacity': 0.3,
      'z-index': 1
    }).update();
    
    cy.style().selector('.highlighted').style({
      'opacity': 1
    }).update();

    return () => {
      if (cyInstance.current) {
        cyInstance.current.destroy();
      }
    };
  }, [data]);

  const handleZoomIn = () => {
    if (cyInstance.current) {
      cyInstance.current.zoom(cyInstance.current.zoom() * 1.2);
    }
  };

  const handleZoomOut = () => {
    if (cyInstance.current) {
      cyInstance.current.zoom(cyInstance.current.zoom() / 1.2);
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
    <div className="relative h-screen bg-[#1a1a2e]">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-6 bg-gradient-to-b from-background/80 to-transparent">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Course Flow Diagram</h1>
        <p className="text-muted-foreground">Interactive visualization of course prerequisites and your progress</p>
      </div>

      {/* Cytoscape Container */}
      <div ref={cyRef} className="w-full h-full" />

      {/* Controls */}
      <div className="absolute top-24 right-6 z-20 flex flex-col gap-2">
        <Button variant="outline" size="icon" onClick={handleZoomIn}>
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={handleZoomOut}>
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={handleFitView}>
          <Maximize2 className="w-4 h-4" />
        </Button>
        <Button 
          variant={showLegend ? "default" : "outline"} 
          size="icon" 
          onClick={() => setShowLegend(!showLegend)}
        >
          <Info className="w-4 h-4" />
        </Button>
      </div>

      {/* Legend */}
      {showLegend && (
        <Card className="absolute bottom-6 left-6 z-20 glass-card border-border/50 max-w-sm">
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3">Course Status</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#10b981]" />
                <span>Completed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#ffd700]" />
                <span>In Progress</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-4 rounded bg-[#2c3e50] border-4 border-[#ef4444]" />
                <span>Failed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-4 rounded bg-[#2c3e50] border-2 border-[#495057]" />
                <span>Not Taken</span>
              </div>
              <div className="border-t border-border/50 pt-2 mt-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-0.5 bg-[#6c757d]" />
                  <span>→ Prerequisite</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-6 h-0.5 bg-[#f59e0b] border-t border-dashed border-[#f59e0b]" />
                  <span>⟷ Corequisite</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tooltip */}
      {tooltipContent && (
        <Card 
          className="absolute z-30 glass-card border-border/50 max-w-md shadow-2xl"
          style={{ 
            left: `${tooltipPosition.x}px`, 
            top: `${tooltipPosition.y}px`,
            transform: 'translateX(10px)'
          }}
        >
          <CardContent className="p-4">
            <h3 className="font-bold text-lg mb-1">{tooltipContent.label}</h3>
            <p className="text-sm text-muted-foreground mb-2">{tooltipContent.title}</p>
            <div className="space-y-1 text-sm">
              <p><strong>Credits:</strong> {tooltipContent.credits}</p>
              <p>
                <strong>Status:</strong>{" "}
                <span 
                  className="capitalize px-2 py-0.5 rounded text-xs font-semibold"
                  style={{
                    backgroundColor: 
                      tooltipContent.status === "completed" ? "#10b981" :
                      tooltipContent.status === "in_progress" ? "#ffd700" :
                      tooltipContent.status === "failed" ? "#ef4444" : "#6c757d",
                    color: "#fff"
                  }}
                >
                  {tooltipContent.status.replace('_', ' ')}
                </span>
              </p>
              
              {tooltipContent.prerequisites && tooltipContent.prerequisites.length > 0 && (
                <div className="mt-2 pt-2 border-t border-border/50">
                  <strong>Prerequisites:</strong>
                  <ul className="list-disc list-inside ml-2 text-xs mt-1">
                    {tooltipContent.prerequisites.map((prereq: any, idx: number) => (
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
              
              {tooltipContent.corequisites && tooltipContent.corequisites.length > 0 && (
                <div className="mt-2">
                  <strong>Corequisites:</strong>
                  <ul className="list-disc list-inside ml-2 text-xs mt-1">
                    {tooltipContent.corequisites.map((coreq: any, idx: number) => (
                      <li key={idx}>{coreq.code || coreq}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CourseFlow;