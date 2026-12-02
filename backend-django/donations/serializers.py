from rest_framework import serializers
from decimal import Decimal

from django.utils import timezone

from .models import Donation, DonationEvent, Organization, Volunteer


class OrganizationSerializer(serializers.ModelSerializer):
    latitude = serializers.FloatField(min_value=-90, max_value=90)
    longitude = serializers.FloatField(min_value=-180, max_value=180)

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "role",
            "email",
            "phone",
            "address",
            "city",
            "latitude",
            "longitude",
            "capacity_kg",
            "verified",
            "created_at",
        ]
        read_only_fields = ["id", "verified", "created_at"]


class VolunteerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Volunteer
        fields = ["id", "name", "phone", "email", "is_available"]


class DonationEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = DonationEvent
        fields = ["id", "status", "note", "created_at"]


class DonationSerializer(serializers.ModelSerializer):
    quantity_kg = serializers.DecimalField(
        max_digits=8, decimal_places=2, min_value=Decimal("0.01")
    )
    servings = serializers.IntegerField(min_value=1)
    latitude = serializers.FloatField(min_value=-90, max_value=90)
    longitude = serializers.FloatField(min_value=-180, max_value=180)
    donor_name = serializers.CharField(source="donor.name", read_only=True)
    assigned_ngo_name = serializers.CharField(
        source="assigned_ngo.name", read_only=True, default=None
    )
    volunteer_name = serializers.CharField(
        source="volunteer.name", read_only=True, default=None
    )
    events = DonationEventSerializer(many=True, read_only=True)

    class Meta:
        model = Donation
        fields = [
            "id",
            "donor",
            "donor_name",
            "title",
            "food_type",
            "quantity_kg",
            "servings",
            "expires_at",
            "pickup_by",
            "address",
            "city",
            "latitude",
            "longitude",
            "status",
            "assigned_ngo",
            "assigned_ngo_name",
            "volunteer",
            "volunteer_name",
            "created_at",
            "events",
        ]
        read_only_fields = [
            "id",
            "status",
            "assigned_ngo",
            "volunteer",
            "created_at",
            "events",
        ]

    def validate(self, attrs):
        pickup_by = attrs.get(
            "pickup_by", self.instance.pickup_by if self.instance else None
        )
        expires_at = attrs.get(
            "expires_at", self.instance.expires_at if self.instance else None
        )
        if pickup_by and pickup_by <= timezone.now():
            raise serializers.ValidationError(
                {"pickup_by": "Pickup deadline must be in the future."}
            )
        if expires_at and expires_at <= timezone.now():
            raise serializers.ValidationError(
                {"expires_at": "Food expiry must be in the future."}
            )
        if pickup_by and expires_at and pickup_by > expires_at:
            raise serializers.ValidationError(
                {"pickup_by": "Pickup deadline must be before the food expires."}
            )
        return attrs
