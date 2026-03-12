# Quick script to populate initial data
import os
import sys
import django

# Add backend directory to path
sys.path.insert(0, os.path.dirname(__file__))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from accounts.models import Program

# Create programs
programs = [
    {'code': 'CS',   'name': 'Computer Science'},
    {'code': 'CE',   'name': 'Computer Engineering'},
    {'code': 'SE',   'name': 'Software Engineering'},
    {'code': 'ME',  'name': 'Mechanical Engineering'},
]

for prog_data in programs:
    program, created = Program.objects.get_or_create(
        code=prog_data['code'],
        defaults={'name': prog_data['name']}
    )
    if created:
        print(f"Created: {program.name}")
    else:
        print(f"Already exists: {program.name}")

print("\nPrograms setup complete!")
