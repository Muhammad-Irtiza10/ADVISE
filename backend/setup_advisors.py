"""
Script to populate the database with initial advisor accounts.
Run this with: python manage.py shell < setup_advisors.py
Or: python setup_advisors.py (if Django is configured)
"""

import os
import django

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from accounts.models import User, Program
from advising.models import Advisor

# Define the 8 advisors with their details
ADVISORS_DATA = [
    {
        "email": "salma.gargar@aurak.ac.ae",
        "first_name": "Salma",
        "last_name": "Gargar",
        "department": "Computer Science",
        "office_location": "Building A, Room 201",
        "bio": "Computer Science Advisor specializing in Software Engineering and CS programs.",
        "assigned_majors": ["Computer Science", "Software Engineering"],
    },
    {
        "email": "aisha.rebea@aurak.ac.ae",
        "first_name": "Aisha",
        "last_name": "Rebea",
        "department": "Business Administration",
        "office_location": "Building B, Room 305",
        "bio": "Business and Marketing programs advisor.",
        "assigned_majors": ["Business Administration", "Marketing"],
    },
    {
        "email": "rowena.abella@aurak.ac.ae",
        "first_name": "Rowena",
        "last_name": "Abella",
        "department": "Engineering",
        "office_location": "Engineering Building, Room 102",
        "bio": "Engineering programs advisor for Civil and Mechanical Engineering.",
        "assigned_majors": ["Civil Engineering", "Mechanical Engineering"],
    },
    {
        "email": "ms.alshehhi@aurak.ac.ae",
        "first_name": "Mariam",
        "last_name": "Al Shehhi",
        "department": "Architecture",
        "office_location": "Building C, Room 210",
        "bio": "Architecture and Design programs advisor.",
        "assigned_majors": ["Architecture", "Interior Design"],
    },
    {
        "email": "micaela.castillo@aurak.ac.ae",
        "first_name": "Micaela",
        "last_name": "Castillo",
        "department": "Computer Science",
        "office_location": "Building A, Room 205",
        "bio": "Computer Science and Information Technology advisor.",
        "assigned_majors": ["Computer Science", "Information Technology"],
    },
    {
        "email": "wigdan.hassan@aurak.ac.ae",
        "first_name": "Wigdan",
        "last_name": "Hassan",
        "department": "Pharmacy",
        "office_location": "Pharmacy Building, Room 301",
        "bio": "Pharmacy programs advisor.",
        "assigned_majors": ["Pharmacy", "Pharmaceutical Sciences"],
    },
    {
        "email": "himankshi.chudasama@aurak.ac.ae",
        "first_name": "Himankshi",
        "last_name": "Chudasama",
        "department": "Dentistry",
        "office_location": "Dental Clinic, Room 105",
        "bio": "Dentistry and Dental Hygiene programs advisor.",
        "assigned_majors": ["Dentistry", "Dental Hygiene"],
    },
    {
        "email": "rashid.ibrahim@aurak.ac.ae",
        "first_name": "Rashid",
        "last_name": "Ibrahim",
        "department": "Business Administration",
        "office_location": "Building B, Room 310",
        "bio": "Business, Finance, and Economics programs advisor.",
        "assigned_majors": ["Business Administration", "Finance"],
    },
]

# Default password for all advisors (they should change it after first login)
DEFAULT_PASSWORD = "advisor123"

def create_advisors():
    """Create User accounts and Advisor profiles for all advisors"""
    created_count = 0
    updated_count = 0
    
    print("=" * 60)
    print("Setting up Advisor Accounts")
    print("=" * 60)
    
    for advisor_data in ADVISORS_DATA:
        email = advisor_data["email"]
        
        # Check if user already exists
        try:
            user = User.objects.get(email=email)
            print(f"✓ User already exists: {email}")
            user_existed = True
        except User.DoesNotExist:
            # Create new user account
            user = User.objects.create_user(
                username=email,
                email=email,
                password=DEFAULT_PASSWORD,
                first_name=advisor_data["first_name"],
                last_name=advisor_data["last_name"],
                is_active=True,
                is_email_verified=True,  # Auto-verify advisors
            )
            print(f"✓ Created user account: {email}")
            user_existed = False
        
        # Update user fields to ensure they're correct
        user.first_name = advisor_data["first_name"]
        user.last_name = advisor_data["last_name"]
        user.is_advisor = True
        user.user_type = 'advisor'
        user.save()
        
        # Check if Advisor profile exists
        try:
            advisor = Advisor.objects.get(user=user)
            print(f"  → Advisor profile already exists, updating...")
            advisor.department = advisor_data["department"]
            advisor.office_location = advisor_data["office_location"]
            advisor.bio = advisor_data.get("bio", "")
            advisor.assigned_majors = advisor_data["assigned_majors"]
            advisor.is_active = True
            advisor.save()
            updated_count += 1
        except Advisor.DoesNotExist:
            # Create Advisor profile
            advisor = Advisor.objects.create(
                user=user,
                department=advisor_data["department"],
                office_location=advisor_data["office_location"],
                bio=advisor_data.get("bio", ""),
                assigned_majors=advisor_data["assigned_majors"],
                is_active=True,
            )
            print(f"  → Created Advisor profile")
            created_count += 1
        
        print(f"  → Department: {advisor_data['department']}")
        print(f"  → Office: {advisor_data['office_location']}")
        print(f"  → Majors: {', '.join(advisor_data['assigned_majors'])}")
        print()
    
    print("=" * 60)
    print("Summary")
    print("=" * 60)
    print(f"Total advisors processed: {len(ADVISORS_DATA)}")
    print(f"New advisor profiles created: {created_count}")
    print(f"Existing profiles updated: {updated_count}")
    print()
    print("Default Login Credentials:")
    print(f"  Email: [advisor email from list above]")
    print(f"  Password: {DEFAULT_PASSWORD}")
    print()
    print("⚠️  IMPORTANT: Advisors should change their password after first login!")
    print("=" * 60)

if __name__ == "__main__":
    try:
        create_advisors()
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
