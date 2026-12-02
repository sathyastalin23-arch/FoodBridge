from django.db import models


class Organization(models.Model):
    class Role(models.TextChoices):
        DONOR = "donor", "Food donor"
        NGO = "ngo", "NGO"

    name = models.CharField(max_length=140)
    role = models.CharField(max_length=12, choices=Role.choices)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=30)
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=80, default="Bengaluru")
    latitude = models.FloatField()
    longitude = models.FloatField()
    capacity_kg = models.PositiveIntegerField(default=0)
    verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Volunteer(models.Model):
    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=30)
    email = models.EmailField(unique=True)
    is_available = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Donation(models.Model):
    class Status(models.TextChoices):
        AVAILABLE = "available", "Available"
        RESERVED = "reserved", "Pickup assigned"
        PICKED_UP = "picked_up", "Picked up"
        DELIVERED = "delivered", "Delivered"
        EXPIRED = "expired", "Expired"

    donor = models.ForeignKey(
        Organization, on_delete=models.PROTECT, related_name="donations"
    )
    title = models.CharField(max_length=140)
    food_type = models.CharField(max_length=60)
    quantity_kg = models.DecimalField(max_digits=8, decimal_places=2)
    servings = models.PositiveIntegerField()
    expires_at = models.DateTimeField()
    pickup_by = models.DateTimeField()
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=80, default="Bengaluru")
    latitude = models.FloatField()
    longitude = models.FloatField()
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.AVAILABLE
    )
    assigned_ngo = models.ForeignKey(
        Organization,
        on_delete=models.SET_NULL,
        related_name="assigned_donations",
        blank=True,
        null=True,
    )
    volunteer = models.ForeignKey(
        Volunteer,
        on_delete=models.SET_NULL,
        related_name="pickups",
        blank=True,
        null=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["pickup_by"]

    def __str__(self):
        return self.title


class DonationEvent(models.Model):
    donation = models.ForeignKey(
        Donation, on_delete=models.CASCADE, related_name="events"
    )
    status = models.CharField(max_length=16, choices=Donation.Status.choices)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
