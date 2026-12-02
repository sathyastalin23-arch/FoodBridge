import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Organization",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=140)),
                ("role", models.CharField(choices=[("donor", "Food donor"), ("ngo", "NGO")], max_length=12)),
                ("email", models.EmailField(max_length=254, unique=True)),
                ("phone", models.CharField(max_length=30)),
                ("address", models.CharField(max_length=255)),
                ("latitude", models.FloatField()),
                ("longitude", models.FloatField()),
                ("capacity_kg", models.PositiveIntegerField(default=0)),
                ("verified", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name="Volunteer",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=120)),
                ("phone", models.CharField(max_length=30)),
                ("email", models.EmailField(max_length=254, unique=True)),
                ("is_available", models.BooleanField(default=True)),
            ],
        ),
        migrations.CreateModel(
            name="Donation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=140)),
                ("food_type", models.CharField(max_length=60)),
                ("quantity_kg", models.DecimalField(decimal_places=2, max_digits=8)),
                ("servings", models.PositiveIntegerField()),
                ("expires_at", models.DateTimeField()),
                ("pickup_by", models.DateTimeField()),
                ("address", models.CharField(max_length=255)),
                ("latitude", models.FloatField()),
                ("longitude", models.FloatField()),
                ("status", models.CharField(choices=[("available", "Available"), ("reserved", "Pickup assigned"), ("picked_up", "Picked up"), ("delivered", "Delivered"), ("expired", "Expired")], default="available", max_length=16)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("assigned_ngo", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="assigned_donations", to="donations.organization")),
                ("donor", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="donations", to="donations.organization")),
                ("volunteer", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="pickups", to="donations.volunteer")),
            ],
            options={"ordering": ["pickup_by"]},
        ),
        migrations.CreateModel(
            name="DonationEvent",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("status", models.CharField(choices=[("available", "Available"), ("reserved", "Pickup assigned"), ("picked_up", "Picked up"), ("delivered", "Delivered"), ("expired", "Expired")], max_length=16)),
                ("note", models.CharField(blank=True, max_length=255)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("donation", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="events", to="donations.donation")),
            ],
            options={"ordering": ["created_at"]},
        ),
    ]
