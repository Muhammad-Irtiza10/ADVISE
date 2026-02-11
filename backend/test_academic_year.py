"""
Test script to verify academic year calculation from transcript admitted_term
"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from accounts.models import User
import re

# Test the parsing logic directly
def parse_academic_year(admitted_term):
    """Test version of get_academic_year logic"""
    if not admitted_term:
        return None
    
    # Parse "Fall 2022" or "Spring 2023"
    match = re.search(r'(Fall|Spring)\s+(\d{4})', admitted_term, re.IGNORECASE)
    if not match:
        return None
    
    semester = match.group(1).capitalize()
    year = int(match.group(2))
    
    if semester == 'Fall':
        return f"{year}-{year + 1}"
    else:  # Spring
        return f"{year - 1}-{year}"

# Test cases
test_cases = [
    ("Fall 2022", "2022-2023"),
    ("Spring 2023", "2022-2023"),
    ("Fall 2021", "2021-2022"),
    ("Spring 2022", "2021-2022"),
    ("Fall 2020", "2020-2021"),
    ("Spring 2024", "2023-2024"),
]

print("Testing academic year calculation from transcript admitted_term:")
print("=" * 60)

all_passed = True
for admitted_term, expected in test_cases:
    result = parse_academic_year(admitted_term)
    status = "✅ PASS" if result == expected else "❌ FAIL"
    if result != expected:
        all_passed = False
    
    print(f"{status} | Admitted: {admitted_term:15} → {result:10} (expected: {expected})")

print("=" * 60)
if all_passed:
    print("\n✅ All tests passed!")
else:
    print("\n❌ Some tests failed!")

print("\nExample usage:")
print("  user = User.objects.get(email='student@aurak.ac.ae')")
print("  academic_year = user.get_academic_year()  # Returns '2022-2023' if Fall 2022")
print("  schedule = Schedule.objects.get(academic_year=academic_year, major='CS')")
