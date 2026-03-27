import datetime

from django.test import TestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from accounts.models import User
from advising.models import Advisor, Appointment, StudentSchedule
from advising.services.slot_service import generate_available_slots
from advising.views import get_advisor_for_user


class SlotGenerationConflictTests(TestCase):
	def setUp(self):
		self.student = User.objects.create_user(
			username='student1',
			email='student1@example.com',
			password='testpass123',
			first_name='Stu',
			last_name='Dent',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor1',
			email='advisor1@example.com',
			password='testpass123',
			first_name='Ad',
			last_name='Visor',
			user_type='advisor',
			is_advisor=True,
		)
		self.advisor = Advisor.objects.create(
			user=self.advisor_user,
			department='Computer Engineering',
			is_active=True,
		)

	def test_legacy_abbreviated_day_still_blocks_slot(self):
		"""Schedules imported as MON/Mon still block availability generation."""
		monday = datetime.date(2026, 3, 30)  # Monday

		StudentSchedule.objects.create(
			student=self.student,
			day_of_week='MON',
			start_time=datetime.time(10, 0),
			end_time=datetime.time(11, 0),
			is_recurring=True,
			course_name='CENG 431',
		)

		slots = generate_available_slots(self.advisor, monday, duration_minutes=30, student=self.student)

		self.assertNotIn('10:00', slots)
		self.assertNotIn('10:30', slots)

	def test_non_conflicting_slot_remains_available(self):
		monday = datetime.date(2026, 3, 30)  # Monday

		StudentSchedule.objects.create(
			student=self.student,
			day_of_week='Monday',
			start_time=datetime.time(10, 0),
			end_time=datetime.time(11, 0),
			is_recurring=True,
			course_name='CENG 431',
		)

		slots = generate_available_slots(self.advisor, monday, duration_minutes=30, student=self.student)

		self.assertIn('09:00', slots)


class AdvisorIdentityResolutionTests(TestCase):
	def test_inactive_advisor_profile_still_resolves(self):
		user = User.objects.create_user(
			username='advisor_inactive',
			email='advisor_inactive@example.com',
			password='testpass123',
			first_name='Ina',
			last_name='Ctive',
			user_type='advisor',
			is_advisor=True,
		)
		advisor = Advisor.objects.create(
			user=user,
			department='Computer Engineering',
			is_active=False,
		)

		resolved = get_advisor_for_user(user)
		self.assertIsNotNone(resolved)
		self.assertEqual(resolved.id, advisor.id)

	def test_email_fallback_resolves_advisor(self):
		user = User.objects.create_user(
			username='advisor_email',
			email='advisor_email@example.com',
			password='testpass123',
			first_name='Em',
			last_name='Ail',
			user_type='advisor',
			is_advisor=True,
		)
		advisor = Advisor.objects.create(
			user=user,
			department='Computer Engineering',
			is_active=True,
		)

		class ShadowUser:
			id = -1
			email = 'advisor_email@example.com'

		resolved = get_advisor_for_user(ShadowUser())
		self.assertIsNotNone(resolved)
		self.assertEqual(resolved.id, advisor.id)


class MeetingNotesDownloadTests(TestCase):
	def setUp(self):
		self.client = APIClient()

		self.student = User.objects.create_user(
			username='student_notes',
			email='student_notes@example.com',
			password='testpass123',
			first_name='Stu',
			last_name='Dent',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor_notes',
			email='advisor_notes@example.com',
			password='testpass123',
			first_name='Ad',
			last_name='Visor',
			user_type='advisor',
			is_advisor=True,
		)
		self.other_user = User.objects.create_user(
			username='other_notes',
			email='other_notes@example.com',
			password='testpass123',
			first_name='Oth',
			last_name='Er',
			user_type='student',
		)

		self.advisor = Advisor.objects.create(
			user=self.advisor_user,
			department='Computer Engineering',
			is_active=True,
		)

		notes_file = SimpleUploadedFile(
			'notes.txt',
			b'meeting notes content',
			content_type='text/plain',
		)
		self.appointment = Appointment.objects.create(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date(2026, 3, 4),
			time=datetime.time(11, 45),
			duration=30,
			status='completed',
			location='Office',
			reason='Academic advising',
			advisor_meeting_notes='Discussed plan',
			meeting_notes_file=notes_file,
			booked_by='Advisor Portal',
		)

	def test_advisor_can_download_meeting_notes(self):
		self.client.force_authenticate(user=self.advisor_user)
		response = self.client.get(f'/api/advising/appointments/{self.appointment.id}/notes/download/')

		self.assertEqual(response.status_code, 200)
		self.assertIn('file_url', response.data)
		self.assertTrue(response.data['file_url'].startswith('http'))

	def test_student_owner_can_download_meeting_notes(self):
		self.client.force_authenticate(user=self.student)
		response = self.client.get(f'/api/advising/appointments/{self.appointment.id}/notes/download/')

		self.assertEqual(response.status_code, 200)
		self.assertIn('file_url', response.data)

	def test_unrelated_user_cannot_download_meeting_notes(self):
		self.client.force_authenticate(user=self.other_user)
		response = self.client.get(f'/api/advising/appointments/{self.appointment.id}/notes/download/')

		self.assertEqual(response.status_code, 403)
