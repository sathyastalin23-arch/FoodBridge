from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("donations", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="organization",
            name="city",
            field=models.CharField(default="Bengaluru", max_length=80),
        ),
        migrations.AddField(
            model_name="donation",
            name="city",
            field=models.CharField(default="Bengaluru", max_length=80),
        ),
    ]
