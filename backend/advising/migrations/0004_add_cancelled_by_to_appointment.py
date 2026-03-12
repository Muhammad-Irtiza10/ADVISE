from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('advising', '0003_add_schedule_type_to_student_schedule'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='cancelled_by',
            field=models.CharField(blank=True, max_length=20, null=True),
        ),
    ]
