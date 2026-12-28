from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('pirates', '0003_review_pirate_queens'),
    ]

    operations = [
        migrations.AlterField(
            model_name='userprofile',
            name='preferred_difficulty',
            field=models.CharField(choices=[('easy', 'Easy (48 shots)'), ('normal', 'Normal (40 shots)'), ('hard', 'Hard (32 shots)')], default='normal', max_length=20),
        ),
    ]
