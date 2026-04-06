import datetime

from django.test import TestCase
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from accounts.models import User
from advising.models import Advisor, AdvisorLeave, Appointment, StudentSchedule
from advising.services.slot_service import generate_available_slots
from advising.views import get_advisor_for_user


class AdvisingModelObjectTests(TestCase):
	def setUp(self):
		self.student = User.objects.create_user(
			username='student_model',
			email='student_model@example.com',
			password='testpass123',
			first_name='Stu',
			last_name='Dent',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor_model',
			email='advisor_model@example.com',
			password='testpass123',
			first_name='Ad',
			last_name='Visor',
			user_type='advisor',
			is_advisor=True,
		)
		self.advisor = Advisor.objects.create(
			user=self.advisor_user,
			department='Computer Engineering',
		)

	def test_advisor_defaults_and_str(self):
		self.assertTrue(self.advisor.is_active)
		self.assertEqual(self.advisor.office_location, 'K-136, Building K')
		self.assertEqual(self.advisor.assigned_majors, [])
		self.assertEqual(str(self.advisor), 'Ad Visor - Computer Engineering')

	def test_appointment_defaults_and_str(self):
		appointment = Appointment.objects.create(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date(2026, 4, 5),
			time=datetime.time(10, 15),
			reason='Semester planning',
		)

		self.assertEqual(appointment.status, 'pending')
		self.assertEqual(appointment.duration, 15)
		self.assertEqual(appointment.location, 'K-136, Building K')
		self.assertEqual(appointment.colleague_emails, [])
		self.assertEqual(str(appointment), 'Stu Dent with Ad Visor on 2026-04-05 at 10:15:00')

	def test_advisor_leave_total_days_inclusive(self):
		leave = AdvisorLeave.objects.create(
			advisor=self.advisor,
			start_date=datetime.date(2026, 4, 10),
			end_date=datetime.date(2026, 4, 12),
			reason='Conference attendance',
		)

		self.assertEqual(leave.total_days, 3)
		self.assertEqual(str(leave), 'Ad Visor - 2026-04-10 to 2026-04-12')

	def test_student_schedule_defaults_and_str(self):
		schedule = StudentSchedule.objects.create(
			student=self.student,
			day_of_week='Monday',
			start_time=datetime.time(8, 30),
			end_time=datetime.time(9, 45),
			course_name='CENG 300',
		)

		self.assertTrue(schedule.is_recurring)
		self.assertEqual(schedule.schedule_type, 'class')
		self.assertEqual(str(schedule), 'Stu Dent - Monday 08:30:00-09:45:00')


class AdvisingPartitionTests(TestCase):
	def setUp(self):
		self.student = User.objects.create_user(
			username='student_partition',
			email='student_partition@example.com',
			password='testpass123',
			first_name='Par',
			last_name='Tition',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor_partition',
			email='advisor_partition@example.com',
			password='testpass123',
			first_name='Ad',
			last_name='Visor',
			user_type='advisor',
			is_advisor=True,
		)
		self.advisor = Advisor.objects.create(
			user=self.advisor_user,
			department='Computer Engineering',
		)

	def test_student_schedule_day_partition_valid_value(self):
		schedule = StudentSchedule(
			student=self.student,
			day_of_week='Friday',
			start_time=datetime.time(9, 0),
			end_time=datetime.time(10, 0),
		)
		schedule.full_clean()

	def test_student_schedule_day_partition_invalid_value(self):
		schedule = StudentSchedule(
			student=self.student,
			day_of_week='Sunday',
			start_time=datetime.time(9, 0),
			end_time=datetime.time(10, 0),
		)
		with self.assertRaises(ValidationError):
			schedule.full_clean()

	def test_appointment_status_partition_valid_value(self):
		appointment = Appointment(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date(2026, 4, 8),
			time=datetime.time(11, 0),
			status='completed',
			reason='Progress review',
		)
		appointment.full_clean()

	def test_appointment_status_partition_invalid_value(self):
		appointment = Appointment(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date(2026, 4, 8),
			time=datetime.time(11, 0),
			status='done',
			reason='Progress review',
		)
		with self.assertRaises(ValidationError):
			appointment.full_clean()

	def test_advisor_department_length_partition_boundary_valid(self):
		advisor_user = User.objects.create_user(
			username='advisor_boundary_valid',
			email='advisor_boundary_valid@example.com',
			password='testpass123',
			first_name='Boundary',
			last_name='Valid',
			user_type='advisor',
			is_advisor=True,
		)
		advisor = Advisor(
			user=advisor_user,
			department='D' * 200,
		)
		advisor.full_clean()

	def test_advisor_department_length_partition_boundary_invalid(self):
		advisor_user = User.objects.create_user(
			username='advisor_boundary_invalid',
			email='advisor_boundary_invalid@example.com',
			password='testpass123',
			first_name='Boundary',
			last_name='Invalid',
			user_type='advisor',
			is_advisor=True,
		)
		advisor = Advisor(
			user=advisor_user,
			department='D' * 201,
		)
		with self.assertRaises(ValidationError):
			advisor.full_clean()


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
		self.client = APIClient(HTTP_X_FORWARDED_PROTO='https')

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


class AdvisingInterfaceTests(TestCase):
	def setUp(self):
		self.client = APIClient(HTTP_X_FORWARDED_PROTO='https')
		self.future_date_str = (datetime.date.today() + datetime.timedelta(days=2)).strftime('%Y-%m-%d')
		self.student = User.objects.create_user(
			username='student_interface',
			email='student_interface@example.com',
			password='testpass123',
			first_name='Inter',
			last_name='Face',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor_interface',
			email='advisor_interface@example.com',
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

	def test_protected_endpoint_requires_authentication(self):
		response = self.client.get('/api/advising/appointments/my/')
		self.assertIn(response.status_code, [401, 403])

	def test_available_slots_missing_date_returns_400(self):
		self.client.force_authenticate(user=self.student)
		response = self.client.get('/api/advising/available-slots/')

		self.assertEqual(response.status_code, 400)
		self.assertIn('message', response.data)

	def test_available_slots_valid_request_returns_contract_fields(self):
		self.client.force_authenticate(user=self.student)
		response = self.client.get(
			f'/api/advising/available-slots/?advisor_id={self.advisor.id}&date=2026-04-06&duration=15'
		)

		self.assertEqual(response.status_code, 200)
		self.assertIn('slots', response.data)
		self.assertIn('advisor_id', response.data)
		self.assertIn('advisor_name', response.data)
		self.assertIn('is_substitute', response.data)

	def test_book_appointment_valid_payload_returns_created(self):
		self.client.force_authenticate(user=self.student)
		response = self.client.post(
			'/api/advising/appointments/book/',
			{
				'advisor_id': self.advisor.id,
				'date': self.future_date_str,
				'time': '09:00',
				'duration': 15,
				'location': 'Office',
				'reason': 'Interface test booking',
			},
			format='json',
		)

		self.assertEqual(response.status_code, 201)
		self.assertIn('message', response.data)
		self.assertIn('appointment', response.data)

	def test_book_appointment_missing_reason_returns_400(self):
		self.client.force_authenticate(user=self.student)
		response = self.client.post(
			'/api/advising/appointments/book/',
			{
				'advisor_id': self.advisor.id,
				'date': self.future_date_str,
				'time': '09:30',
				'duration': 15,
				'location': 'Office',
			},
			format='json',
		)

		self.assertEqual(response.status_code, 400)
		self.assertIn('reason', response.data)


class AdvisingUseCaseTests(TestCase):
	def setUp(self):
		self.client = APIClient(HTTP_X_FORWARDED_PROTO='https')
		self.student = User.objects.create_user(
			username='student_use_case',
			email='student_use_case@example.com',
			password='testpass123',
			first_name='Use',
			last_name='Case',
			user_type='student',
		)
		self.advisor_user = User.objects.create_user(
			username='advisor_use_case',
			email='advisor_use_case@example.com',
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

	def test_student_books_then_advisor_approves_then_student_sees_confirmed(self):
		date_str = (datetime.date.today() + datetime.timedelta(days=2)).strftime('%Y-%m-%d')

		self.client.force_authenticate(user=self.student)
		book_response = self.client.post(
			'/api/advising/appointments/book/',
			{
				'advisor_id': self.advisor.id,
				'date': date_str,
				'time': '09:00',
				'duration': 15,
				'location': 'Office',
				'reason': 'Use case booking flow',
			},
			format='json',
		)
		self.assertEqual(book_response.status_code, 201)
		appointment_id = book_response.data['appointment']['id']

		self.client.force_authenticate(user=self.advisor_user)
		pending_response = self.client.get('/api/advising/advisor/requests/pending/')
		self.assertEqual(pending_response.status_code, 200)
		pending_ids = [item['id'] for item in pending_response.data]
		self.assertIn(appointment_id, pending_ids)

		approve_response = self.client.patch(f'/api/advising/advisor/appointments/{appointment_id}/approve/', {}, format='json')
		self.assertEqual(approve_response.status_code, 200)

		self.client.force_authenticate(user=self.student)
		my_appointments_response = self.client.get('/api/advising/appointments/my/')
		self.assertEqual(my_appointments_response.status_code, 200)
		matching = [a for a in my_appointments_response.data if a['id'] == appointment_id]
		self.assertEqual(len(matching), 1)
		self.assertEqual(matching[0]['status'], 'confirmed')

	def test_student_cancels_confirmed_appointment_with_reason(self):
		appointment = Appointment.objects.create(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date.today() + datetime.timedelta(days=3),
			time=datetime.time(10, 0),
			duration=15,
			status='confirmed',
			location='Office',
			reason='Need advising',
		)

		self.client.force_authenticate(user=self.student)
		response = self.client.patch(
			f'/api/advising/appointments/{appointment.id}/cancel/',
			{'reason': 'Class conflict'},
			format='json',
		)

		self.assertEqual(response.status_code, 200)
		appointment.refresh_from_db()
		self.assertEqual(appointment.status, 'cancelled')
		self.assertEqual(appointment.rejection_reason, 'Class conflict')

	def test_student_submits_feedback_once_for_completed_appointment(self):
		appointment = Appointment.objects.create(
			student=self.student,
			advisor=self.advisor,
			date=datetime.date.today() - datetime.timedelta(days=1),
			time=datetime.time(11, 0),
			duration=15,
			status='completed',
			location='Office',
			reason='Feedback flow',
		)

		self.client.force_authenticate(user=self.student)
		first_response = self.client.post(
			f'/api/advising/appointments/{appointment.id}/feedback/',
			{'rating': 5, 'comment': 'Very helpful session'},
			format='json',
		)
		self.assertEqual(first_response.status_code, 200)

		second_response = self.client.post(
			f'/api/advising/appointments/{appointment.id}/feedback/',
			{'rating': 4, 'comment': 'Second submission should be blocked'},
			format='json',
		)
		self.assertEqual(second_response.status_code, 400)
		self.assertIn('already been submitted', second_response.data['message'])
