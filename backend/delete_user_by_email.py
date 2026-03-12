# Script to delete a user (advisor) by email
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'advise_project.settings')
django.setup()

from accounts.models import User

EMAIL = "rashid.ibrahim@aurak.ac.ae"

try:
    user = User.objects.get(email=EMAIL)
    user.delete()
    print(f"Deleted user with email: {EMAIL}")
except User.DoesNotExist:
    print(f"No user found with email: {EMAIL}")
