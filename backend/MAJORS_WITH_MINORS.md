# Majors with Minors - Implementation Guide

## Overview
The system now fully supports students having both a **major** and an optional **minor** program. Students with minors have access to courses from both programs.

---

## How It Works

### Database Model
The `User` model now has two program fields:

```python
class User(AbstractUser):
    program = models.ForeignKey(Program, ..., related_name='students_major')  # Major
    minor = models.ForeignKey(Program, ..., related_name='students_minor')    # Minor (optional)
```

### Smart Plan Generator Logic

**For students with ONLY a major:**
```
Courses shown = Major courses + Shared courses
```

**For students with major AND minor:**
```
Courses shown = Major courses + Minor courses + Shared courses
```

**Example:**
- **Student:** CS major with Math minor
- **Sees:** CSCI* courses + MATH* courses + Shared courses (ENGL, PHYS, etc.)
- **Doesn't see:** CENG* (CE courses), MEEN* (ME courses), etc.

---

## Use Cases

### Use Case 1: CS Major with Math Minor
```
Major: Computer Science (CS)
Minor: Mathematics (MATH)

Available courses:
✓ CSCI 211 - Object Oriented Programming (from major)
✓ MATH 301 - Abstract Algebra (from minor)
✓ PHYS 110 - University Physics I (shared)
✗ CENG 335 - Computer Architecture (CE course, excluded)
```

### Use Case 2: Business Major with Psychology Minor
```
Major: Business Administration (BA)
Minor: Psychology (PSY)

Available courses:
✓ BADM 301 - Marketing Management (from major)
✓ PSYC 205 - Developmental Psychology (from minor)
✓ ENGL 101 - Composition (shared)
✗ CSCI 211 - OOP (CS course, excluded)
```

### Use Case 3: Double Major (treated as major + minor)
```
Major: Computer Science (CS)
Minor: Electrical Engineering (EE)  ← Uses minor field

Available courses:
✓ CSCI courses
✓ EEEN courses
✓ Shared courses
```

---

## Setting Up Minors

### Method 1: Django Admin
1. Go to Django Admin → Users
2. Select a student
3. Set their **Program** (major)
4. Set their **Minor** (if applicable)
5. Save

### Method 2: Python Shell
```python
from accounts.models import User, Program

# Get student and programs
student = User.objects.get(student_id='2023001')
cs_program = Program.objects.get(code='CS')
math_program = Program.objects.get(code='MATH')

# Assign major and minor
student.program = cs_program
student.minor = math_program
student.save()
```

### Method 3: Through API (Frontend)
Update the user profile endpoint to allow setting minor:
```javascript
// In user profile update
{
  program: 'CS',      // Major
  minor: 'MATH'       // Minor (optional)
}
```

---

## API Response

The Smart Plan Generator now returns minor information:

```json
{
  "term": "Spring 2026",
  "term_code": "2026SP",
  "program": "Computer Science",
  "minor": "Mathematics",  // NEW: Shows minor if student has one
  "recommended_courses": [
    {
      "code": "CSCI 315",
      "title": "Design Analysis and Algorithms",
      "credits": 3
    },
    {
      "code": "MATH 301",
      "title": "Abstract Algebra",
      "credits": 3
    }
  ]
}
```

---

## Frontend Integration

### Display Minor in UI
Update `GraduationTimeline.tsx` to show minor:

```tsx
{degreeProgress?.minor && (
  <Badge variant="secondary">
    Minor: {degreeProgress.minor}
  </Badge>
)}
```

### Profile Page
Add minor selection field:

```tsx
<Select
  value={userMinor}
  onValueChange={setUserMinor}
>
  <SelectTrigger>
    <SelectValue placeholder="Select Minor (optional)" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="">None</SelectItem>
    {programs.map(p => (
      <SelectItem key={p.code} value={p.code}>
        {p.name}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

---

## Common Scenarios

### Scenario 1: Student Starts with Only Major
```
Initial: program=CS, minor=null
Courses: CS + Shared
```

### Scenario 2: Student Adds Minor Later
```
Update: program=CS, minor=MATH
Courses: CS + MATH + Shared
```

### Scenario 3: Student Drops Minor
```
Update: program=CS, minor=null
Courses: CS + Shared (MATH courses disappear)
```

### Scenario 4: Student Changes Minor
```
Before: program=CS, minor=MATH
After: program=CS, minor=PHYS
Courses: CS + PHYS + Shared (MATH courses replaced by PHYS)
```

---

## Configuration (No Changes Needed!)

The `assign_course_programs.py` script doesn't need any updates. It continues to assign courses to their programs, and the Smart Plan Generator automatically includes courses from both major and minor.

**Example:**
```python
# In PROGRAM_MAPPING - works for both majors and minors
'MATH': {
    'name': 'Mathematics',
    'prefixes': ['MATH'],
},
```

If a student has MATH as their minor, they'll automatically see MATH courses!

---

## Benefits

✅ **Flexible:** Students can pursue multiple areas of study
✅ **Automatic:** No manual course unlocking needed
✅ **Consistent:** Same filtering logic for majors and minors
✅ **Scalable:** Any program can be used as a minor
✅ **Backward Compatible:** Students without minors work as before

---

## Important Notes

### 1. Minors Are Optional
- Most students will only have a major
- The `minor` field defaults to `null`
- System works perfectly fine without minors

### 2. Any Program Can Be a Minor
- No separate "minor programs" needed
- Use the same Program model for both
- Example: CS can be someone's major and another's minor

### 3. Course Overlap Is OK
- If minor courses overlap with major courses, no problem
- Database handles duplicates automatically (unique constraint)
- Student simply sees each course once

### 4. Prerequisites Work Across Programs
- Prerequisites are checked across all available courses
- Example: CS major with Math minor can take CSCI 315 if they completed MATH prerequisites

---

## Testing

### Test 1: CS Major Only
```python
student.program = cs_program
student.minor = None
# Should see: CS + Shared courses only
```

### Test 2: CS Major + Math Minor
```python
student.program = cs_program
student.minor = math_program
# Should see: CS + MATH + Shared courses
```

### Test 3: Generate Smart Plan
```bash
# Call API as CS student with Math minor
POST /api/graduation/smart-study-plan/
# Response should include CS, MATH, and Shared courses
```

---

## Migration Applied

The following migration has been created and applied:
```
accounts/migrations/0009_user_minor_alter_user_program.py
  - Add field minor to user
  - Alter field program on user (added related_name)
```

---

## Questions?

**Q: Can a student have multiple minors?**
A: Currently only one minor is supported. For multiple minors, you'd need to change the model to ManyToManyField.

**Q: Can a student's major and minor be the same?**
A: Technically yes, but it doesn't make sense. You can add validation to prevent this.

**Q: Do minors affect graduation requirements?**
A: That depends on your university's policies. The system shows courses, but degree requirement calculation is separate.

**Q: Can advisors set students' minors?**
A: Yes, through Django admin. You can also add this feature to the advisor dashboard.

---

## Related Files

- `backend/accounts/models.py` - User model with minor field
- `backend/graduation/views.py` - Smart Plan Generator (lines 623-645)
- `backend/accounts/migrations/0009_user_minor_alter_user_program.py` - Migration

---

**Last Updated:** March 8, 2026
