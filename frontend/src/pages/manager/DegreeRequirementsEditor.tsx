
import { useEffect, useState } from "react";
import axios from "axios";
import { Search, Plus, Trash2, Edit2, Save, X, BookOpen } from "lucide-react";

type ScheduleRow = {
    id: number;
    major: string;
    major_display: string;
    academic_year: string;
};

type CourseRow = {
    id: number;
    code: string;
    title: string;
    credits: number;
    year: string;
    semester: string;
};

export function DegreeRequirementsEditor() {
    const API = "http://localhost:8000/api/advising/manager/degree-requirements";
    
    const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
    const [selectedSchedule, setSelectedSchedule] = useState<string>("");
    const [courses, setCourses] = useState<CourseRow[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    
    // editing row tracking
    const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
    const [editFormData, setEditFormData] = useState<Partial<CourseRow>>({});
    
    // new course
    const [isAdding, setIsAdding] = useState(false);
    const [newCourseData, setNewCourseData] = useState({
        code: "", title: "", credits: 3, year: "", semester: ""
    });

    useEffect(() => {
        fetchSchedules();
    }, []);

    useEffect(() => {
        if (selectedSchedule) {
            fetchCourses(selectedSchedule);
        }
    }, [selectedSchedule]);

    const getAuthHeaders = () => {
        const token = localStorage.getItem("access_token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    const fetchSchedules = async () => {
        try {
            const res = await axios.get<ScheduleRow[]>(`${API}/schedules/`, getAuthHeaders());
            setSchedules(res.data);
        } catch (err) {
            console.error("Failed to fetch schedules", err);
        }
    };

    const fetchCourses = async (scheduleId: string) => {
        try {
            const res = await axios.get<CourseRow[]>(`${API}/schedules/${scheduleId}/courses/`, getAuthHeaders());
            setCourses(res.data);
        } catch (err) {
            console.error("Failed to fetch courses", err);
        }
    };

    const handleDelete = async (courseId: number) => {
        if (!confirm("Are you sure you want to delete this course from the degree requirements?")) return;
        try {
            await axios.delete(`${API}/courses/${courseId}/`, getAuthHeaders());
            setCourses(courses.filter(c => c.id !== courseId));
        } catch (err) {
            console.error(err);
            alert("Failed to delete.");
        }
    };

    const handleSaveEdit = async (courseId: number) => {
        try {
            const res = await axios.put<CourseRow>(`${API}/courses/${courseId}/`, editFormData, getAuthHeaders());
            setCourses(courses.map(c => c.id === courseId ? res.data : c));
            setEditingCourseId(null);
        } catch (err) {
            console.error(err);
            alert("Failed to update.");
        }
    };

    const handleAddCourse = async () => {
        try {
            const res = await axios.post<CourseRow>(`${API}/schedules/${selectedSchedule}/courses/add/`, newCourseData, getAuthHeaders());
            setCourses([res.data, ...courses]);
            setIsAdding(false);
            setNewCourseData({code: "", title: "", credits: 3, year: "", semester: ""});
        } catch (err) {
            console.error(err);
            alert("Failed to add course.");
        }
    };

    const filteredCourses = courses.filter(c => 
        (c.code || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
        (c.title || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="glass rounded-2xl border border-slate-800/60 p-6 text-white text-sm mt-4">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                Edit Degree Requirements
            </h2>
            
            <p className="text-slate-400 mb-6">
                Modifying an existing schedule updates the requirements for all students tracking against that year. 
                Keep older students on older requirements by adding new schedules per year rather than overwriting.
            </p>

            <div className="mb-6 flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                    <label className="text-xs text-slate-400 mb-1 block">Select Major</label>
                    <select 
                        value={selectedSchedule} 
                        onChange={(e) => setSelectedSchedule(e.target.value)}
                        className="w-full bg-[#0a0f1c] border border-slate-700 rounded-lg px-3 py-2 outline-none text-slate-200"
                    >
                        <option value="">-- Choose a Major --</option>
                        {schedules.map(s => (
                            <option key={s.id} value={s.id}>
                                {s.major_display}
                            </option>
                        ))}
                    </select>
                </div>
                {selectedSchedule && (
                    <div className="flex-1">
                        <label className="text-xs text-slate-400 mb-1 block">Search Courses</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                            <input 
                                type="text"
                                placeholder="Search by course code or title..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full bg-[#0a0f1c] border border-slate-700 rounded-lg pl-9 pr-3 py-2 outline-none"
                            />
                        </div>
                    </div>
                )}
            </div>

            {selectedSchedule && (
                <div>
                    <div className="flex justify-between items-center mb-3">
                        <h3 className="font-medium text-slate-200">Courses</h3>
                        <button 
                            onClick={() => setIsAdding(!isAdding)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs transition-colors"
                        >
                            {isAdding ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                            {isAdding ? "Cancel Adding" : "Add Course"}
                        </button>
                    </div>

                    <div className="overflow-x-auto border border-slate-700/50 rounded-lg">
                        <table className="w-full text-left">
                            <thead className="bg-[#0a0f1c]">
                                <tr>
                                    <th className="px-4 py-3 font-medium text-slate-300">Code</th>
                                    <th className="px-4 py-3 font-medium text-slate-300">Title</th>
                                    <th className="px-4 py-3 font-medium text-slate-300">Credits</th>
                                    <th className="px-4 py-3 font-medium text-slate-300">Year</th>
                                    <th className="px-4 py-3 font-medium text-slate-300">Semester</th>
                                    <th className="px-4 py-3 font-medium text-slate-300 flex justify-end">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {isAdding && (
                                    <tr className="bg-indigo-900/20">
                                        <td className="px-3 py-2">
                                            <input type="text" value={newCourseData.code} onChange={(e) => setNewCourseData({...newCourseData, code: e.target.value})} className="w-full bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs" placeholder="CSC 101"/>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="text" value={newCourseData.title} onChange={(e) => setNewCourseData({...newCourseData, title: e.target.value})} className="w-full bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs" placeholder="Intro to CS"/>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="number" value={newCourseData.credits} onChange={(e) => setNewCourseData({...newCourseData, credits: parseInt(e.target.value)})} className="w-16 bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs"/>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="text" value={newCourseData.year} onChange={(e) => setNewCourseData({...newCourseData, year: e.target.value})} className="w-16 bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs" placeholder="Y1"/>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="text" value={newCourseData.semester} onChange={(e) => setNewCourseData({...newCourseData, semester: e.target.value})} className="w-16 bg-slate-900 border border-slate-700 px-2 py-1 rounded text-xs" placeholder="S1"/>
                                        </td>
                                        <td className="px-3 py-2 flex justify-end">
                                            <button onClick={handleAddCourse} className="text-green-400 hover:text-green-300 p-1 bg-green-500/10 rounded flex items-center gap-1"><Save className="w-3.5 h-3.5"/> Save</button>
                                        </td>
                                    </tr>
                                )}

                                {filteredCourses.map(c => {
                                    const isEditing = editingCourseId === c.id;
                                    return (
                                        <tr key={c.id} className="hover:bg-slate-800/30">
                                            <td className="px-4 py-3 font-medium text-slate-200">
                                                {isEditing ? <input value={editFormData.code} onChange={e => setEditFormData({...editFormData, code: e.target.value})} className="w-24 bg-slate-900 border border-slate-600 px-1 py-0.5 rounded text-xs" /> : c.code}
                                            </td>
                                            <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                                                {isEditing ? <input value={editFormData.title} onChange={e => setEditFormData({...editFormData, title: e.target.value})} className="w-full bg-slate-900 border border-slate-600 px-1 py-0.5 rounded text-xs" /> : c.title}
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">
                                                {isEditing ? <input type="number" value={editFormData.credits} onChange={e => setEditFormData({...editFormData, credits: parseInt(e.target.value)})} className="w-12 bg-slate-900 border border-slate-600 px-1 py-0.5 rounded text-xs" /> : c.credits}
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">
                                                {isEditing ? <input value={editFormData.year || ""} onChange={e => setEditFormData({...editFormData, year: e.target.value})} className="w-12 bg-slate-900 border border-slate-600 px-1 py-0.5 rounded text-xs" /> : (c.year || "-")}
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">
                                                {isEditing ? <input value={editFormData.semester || ""} onChange={e => setEditFormData({...editFormData, semester: e.target.value})} className="w-12 bg-slate-900 border border-slate-600 px-1 py-0.5 rounded text-xs" /> : (c.semester || "-")}
                                            </td>
                                            <td className="px-4 py-3 flex gap-2 justify-end">
                                                {isEditing ? (
                                                    <>
                                                        <button onClick={() => setEditingCourseId(null)} className="text-slate-400 hover:text-slate-300"><X className="w-4 h-4"/></button>
                                                        <button onClick={() => handleSaveEdit(c.id)} className="text-green-400 hover:text-green-300"><Save className="w-4 h-4"/></button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button onClick={() => {setEditingCourseId(c.id); setEditFormData(c);}} className="text-indigo-400 hover:text-indigo-300 p-1"><Edit2 className="w-4 h-4"/></button>
                                                        <button onClick={() => handleDelete(c.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 className="w-4 h-4"/></button>
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredCourses.length === 0 && !isAdding && (
                                    <tr>
                                        <td colSpan={6} className="text-center py-6 text-slate-500">No courses found matching your criteria.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

