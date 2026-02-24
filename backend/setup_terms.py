"""
Script to populate default term configurations for course schedule
Run this with: python setup_terms.py
"""

import os
import django

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from schedule.models import TermConfiguration

# Define default terms
TERMS = [
    {
        "term_code": "2026SP",
        "term_name": "Spring 2026",
        "schedule_url": "https://eums.aurak.ac.ae/Public/Schedule?O4Q3pr/tXYacjW5DcF31VgsNp7OGnGQaGPOWaghvO1Cmkzcrbna7gkBQzA/RZgy6",
        "is_active": True,
        "start_date": None,
        "end_date": None,
    },
    {
        "term_code": "2025FA",
        "term_name": "Fall 2025",
        "schedule_url": "https://eums.aurak.ac.ae/Public/Schedule?pP2B+WCXM9sACe+cp4Q16A6gEIfjTaNVFaBGrVQLhJk=",
        "is_active": True,
        "start_date": None,
        "end_date": None,
    },
    {
        "term_code": "2025SU",
        "term_name": "Summer 2025",
        "schedule_url": "https://eums.aurak.ac.ae/Public/Schedule?pP2B+WCXM9sACe+cp4Q16A6gEIfjTaNVFaBGrVQLhJk=",
        "is_active": False,
        "start_date": None,
        "end_date": None,
    },
]

def setup_terms():
    """Create or update term configurations"""
    print("=" * 60)
    print("Setting up Term Configurations")
    print("=" * 60)
    
    created_count = 0
    updated_count = 0
    
    for term_data in TERMS:
        term_code = term_data["term_code"]
        
        # Check if term already exists
        term, created = TermConfiguration.objects.get_or_create(
            term_code=term_code,
            defaults=term_data
        )
        
        if created:
            print(f"✓ Created: {term_data['term_name']} ({term_code})")
            print(f"  URL: {term_data['schedule_url']}")
            print(f"  Active: {term_data['is_active']}")
            created_count += 1
        else:
            # Update existing term
            for key, value in term_data.items():
                setattr(term, key, value)
            term.save()
            print(f"✓ Updated: {term_data['term_name']} ({term_code})")
            updated_count += 1
        print()
    
    print("=" * 60)
    print("Summary")
    print("=" * 60)
    print(f"Terms created: {created_count}")
    print(f"Terms updated: {updated_count}")
    print(f"Total terms: {TermConfiguration.objects.count()}")
    print("=" * 60)

if __name__ == "__main__":
    try:
        setup_terms()
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
