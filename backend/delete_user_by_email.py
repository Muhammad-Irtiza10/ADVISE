# Script to delete a user by email
import os
import sys
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from accounts.models import User

if len(sys.argv) < 2:
    print("Usage: python delete_user_by_email.py <email>")
    sys.exit(1)

EMAIL = sys.argv[1]

try:
    user = User.objects.get(email=EMAIL)
    user.delete()
    print(f"Deleted user with email: {EMAIL}")
except User.DoesNotExist:
    print(f"No user found with email: {EMAIL}")
