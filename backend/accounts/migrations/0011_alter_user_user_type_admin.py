from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0010_remove_user_minor_alter_user_program'),
    ]

    operations = [
        migrations.AlterField(
            model_name='user',
            name='user_type',
            field=models.CharField(
                choices=[
                    ('student', 'Student'),
                    ('advisor', 'Advisor'),
                    ('manager', 'Manager'),
                    ('admin', 'Admin'),
                ],
                default='student',
                max_length=10,
            ),
        ),
    ]
