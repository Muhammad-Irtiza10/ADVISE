# Adding New Majors/Programs - Guide

## Overview
The system is now **fully scalable** and supports unlimited majors/programs through a configuration-based approach. No code changes are needed to add new majors - just update the configuration.

---

## How to Add a New Major

### Step 1: Update the Configuration
Edit `backend/assign_course_programs.py` and add your program to the `PROGRAM_MAPPING` dictionary:

```python
PROGRAM_MAPPING = {
    # ... existing programs ...
    
    'BA': {
        'name': 'Business Administration',
        'prefixes': ['BADM', 'BUSN'],  # Course prefixes for this major
    },
    'MKT': {
        'name': 'Marketing',
        'prefixes': ['MKTG'],
    },
    # Add as many as you need!
}
```

**Format:**
- **Key:** Short program code (e.g., 'BA', 'MKT', 'EE')
- **name:** Full program name displayed to users
- **prefixes:** List of course code prefixes that belong to this program

### Step 2: Run the Assignment Script
```bash
cd backend
python assign_course_programs.py
```

This will:
1. Create the program in the database (if it doesn't exist)
2. Assign all matching courses to the program
3. Show a detailed summary

### Step 3: Done! ✅
The Smart Plan Generator will now automatically filter courses by program.

---

## Examples

### Example 1: Adding Architecture Program
```python
'ARCH': {
    'name': 'Architecture',
    'prefixes': ['ARCH', 'ARCD'],  # ARCH and ARCD courses
},
```

### Example 2: Adding Multiple Business Programs
```python
'BA': {
    'name': 'Business Administration',
    'prefixes': ['BADM', 'BUSN'],
},
'FIN': {
    'name': 'Finance',
    'prefixes': ['FINC'],
},
'ACCT': {
    'name': 'Accounting',
    'prefixes': ['ACCT'],
},
```

### Example 3: Multiple Prefixes for One Program
```python
'DS': {
    'name': 'Data Science',
    'prefixes': ['DSCI', 'DATA', 'STAT'],  # Multiple prefixes
},
```

---

## Shared Courses

Courses available to **ALL programs** are defined in `SHARED_PREFIXES`:

```python
SHARED_PREFIXES = [
    'MATH', 'PHYS',  # Math and Physics
    'ENGL', 'WRIT',  # English/Writing
    'ARAB', 'FREN', 'SPAN',  # Languages
    'GEN ED', 'GENED',  # General Education
    # ... etc
]
```

**When to add to SHARED_PREFIXES:**
- General education courses
- University-wide requirements
- Courses taken by students from multiple majors

**When NOT to add:**
- Major-specific courses (add to program mapping instead)

---

## Current Programs (as of March 2026)

| Code | Program Name | Prefixes | Courses |
|------|--------------|----------|---------|
| CS | Computer Science | CSCI, CSAI | 18 |
| CE | Computer Engineering | CENG, CMPE | 4 |
| SE | Software Engineering | SWEN | 0 |
| EE | Electrical Engineering | EEEN, ELEC | 2 |
| ME | Mechanical Engineering | MEEN, MECH | 0 |
| CE_CIVIL | Civil Engineering | CVEN, CIVL | 0 |
| BIO | Biology | BIOL | 0 |
| CHEM | Chemistry | CHEM | 0 |

**Shared courses:** 19 (MATH, PHYS, ENGL, etc.)

---

## How It Works

### 1. Course Assignment Logic
```
For each course:
  1. Check if code starts with a SHARED_PREFIX → Mark as shared (program=NULL)
  2. Check if code starts with any program prefix → Assign to that program
  3. Otherwise → Mark as shared with warning (unknown prefix)
```

### 2. Smart Plan Generator
```python
# In graduation/views.py
if user_program:
    all_courses = Course.objects.filter(
        Q(program=user_program) | Q(program__isnull=True)
    )
```

Students only see:
- Courses specific to their major
- Shared courses (program=NULL)

---

## Advantages

✅ **Scalable:** Add unlimited majors by editing one config file
✅ **No Code Changes:** No need to modify views or business logic
✅ **Automatic Filtering:** Smart Plan Generator auto-filters by program
✅ **Flexible:** Support multiple prefixes per program
✅ **Maintainable:** Single source of truth for all mappings
✅ **Auditable:** Run script anytime to reassign courses

---

## Troubleshooting

### Problem: New program not showing in Smart Plan
**Solution:** Make sure:
1. Program exists in database: `python manage.py shell -c "from accounts.models import Program; print(Program.objects.all())"`
2. Student has program assigned: Check user's `program` field
3. Courses are assigned: Run `python assign_course_programs.py`

### Problem: Courses not appearing for students
**Solution:** Check if courses are assigned to the correct program:
```bash
python manage.py shell -c "from flowchart.models import Course; from accounts.models import Program; p = Program.objects.get(code='CS'); print(f'CS courses: {Course.objects.filter(program=p).count()}')"
```

### Problem: Too many courses showing
**Solution:** Some courses might be marked as shared when they shouldn't be. Check `SHARED_PREFIXES` and remove program-specific prefixes.

---

## Future Enhancements

Consider these improvements for even better scalability:

1. **Admin Interface:** Create Django admin panel to manage program mappings
2. **Database Configuration:** Move PROGRAM_MAPPING to database table
3. **API Endpoint:** Allow program managers to update mappings via API
4. **Batch Import:** CSV/Excel upload for bulk course-program assignments
5. **Conflict Detection:** Warn when multiple programs claim same prefix
6. **Audit Logs:** Track when courses are reassigned between programs

---

## Questions?

Contact the development team or refer to:
- `backend/assign_course_programs.py` - The configuration file
- `backend/graduation/views.py` - Smart Plan Generator logic
- `backend/flowchart/models.py` - Course model definition
