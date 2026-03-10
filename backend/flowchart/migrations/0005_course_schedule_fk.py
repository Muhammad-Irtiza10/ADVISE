import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('flowchart', '0004_seatsnapshot_seatwatchlist'),
    ]

    operations = [
        # 1. Drop the old unique_together (it doesn't include schedule yet)
        migrations.AlterUniqueTogether(
            name='course',
            unique_together=set(),
        ),
        # 2. Add the schedule FK (nullable so existing rows aren't broken)
        migrations.AddField(
            model_name='course',
            name='schedule',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='courses',
                to='flowchart.schedule',
            ),
        ),
        # 3. Re-add unique_together now including schedule
        migrations.AlterUniqueTogether(
            name='course',
            unique_together={('schedule', 'code', 'title', 'year', 'semester')},
        ),
    ]
