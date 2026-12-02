from datetime import timedelta

import requests
from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response

from .models import Donation, DonationEvent, Organization, Volunteer
from .serializers import (
    DonationSerializer,
    OrganizationSerializer,
    VolunteerSerializer,
)


class OrganizationViewSet(viewsets.ModelViewSet):
    queryset = Organization.objects.all().order_by("name")
    serializer_class = OrganizationSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        role = self.request.query_params.get("role")
        if role:
            queryset = queryset.filter(role=role)
        return queryset


class VolunteerViewSet(viewsets.ModelViewSet):
    queryset = Volunteer.objects.all().order_by("name")
    serializer_class = VolunteerSerializer


class DonationViewSet(viewsets.ModelViewSet):
    queryset = Donation.objects.select_related(
        "donor", "assigned_ngo", "volunteer"
    ).prefetch_related("events")
    serializer_class = DonationSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        donation_status = self.request.query_params.get("status")
        if donation_status:
            queryset = queryset.filter(status=donation_status)
        return queryset

    def perform_create(self, serializer):
        donation = serializer.save()
        DonationEvent.objects.create(
            donation=donation, status=donation.status, note="Donation posted"
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def assign(self, request, pk=None):
        donation = self.get_object()
        donation = Donation.objects.select_for_update().get(pk=donation.pk)
        volunteer_id = request.data.get("volunteer_id")
        ngo_id = request.data.get("ngo_id")
        try:
            volunteer = Volunteer.objects.select_for_update().get(
                pk=volunteer_id, is_available=True
            )
        except (Volunteer.DoesNotExist, TypeError, ValueError):
            return Response(
                {"detail": "Choose an available volunteer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ngo = None
        if ngo_id:
            try:
                ngo = Organization.objects.get(
                    pk=ngo_id,
                    role=Organization.Role.NGO,
                    verified=True,
                    capacity_kg__gte=donation.quantity_kg,
                )
            except (Organization.DoesNotExist, TypeError, ValueError):
                return Response(
                    {"detail": "Choose a verified NGO with enough receiving capacity."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if donation.status != Donation.Status.AVAILABLE:
            return Response(
                {"detail": "Only available donations can be assigned."},
                status=status.HTTP_409_CONFLICT,
            )
        if donation.pickup_by <= timezone.now() or donation.expires_at <= timezone.now():
            return Response(
                {"detail": "This donation is past its pickup or expiry deadline."},
                status=status.HTTP_409_CONFLICT,
            )
        donation.volunteer = volunteer
        donation.assigned_ngo = ngo
        donation.status = Donation.Status.RESERVED
        donation.save(update_fields=["volunteer", "assigned_ngo", "status"])
        volunteer.is_available = False
        volunteer.save(update_fields=["is_available"])
        DonationEvent.objects.create(
            donation=donation, status=donation.status, note="Pickup assigned"
        )
        donation.refresh_from_db()
        return Response(self.get_serializer(donation).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def update_status(self, request, pk=None):
        donation = self.get_object()
        donation = Donation.objects.select_for_update().get(pk=donation.pk)
        next_status = request.data.get("status")
        transitions = {
            Donation.Status.RESERVED: Donation.Status.PICKED_UP,
            Donation.Status.PICKED_UP: Donation.Status.DELIVERED,
        }
        if transitions.get(donation.status) != next_status:
            return Response(
                {"detail": "This donation cannot move to that status."},
                status=status.HTTP_409_CONFLICT,
            )
        donation.status = next_status
        donation.save(update_fields=["status"])
        note = request.data.get("note", "").strip()
        DonationEvent.objects.create(
            donation=donation, status=donation.status, note=note
        )
        if donation.status == Donation.Status.DELIVERED and donation.volunteer:
            donation.volunteer.is_available = True
            donation.volunteer.save(update_fields=["is_available"])
        donation.refresh_from_db()
        return Response(self.get_serializer(donation).data)


@api_view(["GET"])
def dashboard_summary(request):
    now = timezone.now()
    donations = Donation.objects.all()
    month_ago = now - timedelta(days=30)
    return Response(
        {
            "total_donations": donations.count(),
            "active_donations": donations.filter(
                status__in=[Donation.Status.AVAILABLE, Donation.Status.RESERVED]
            ).count(),
            "meals_rescued": donations.filter(
                status=Donation.Status.DELIVERED
            ).aggregate(total=Sum("servings"))["total"]
            or 0,
            "food_rescued_kg": float(
                donations.filter(status=Donation.Status.DELIVERED).aggregate(
                    total=Sum("quantity_kg")
                )["total"]
                or 0
            ),
            "monthly_food_kg": float(
                donations.filter(
                    status=Donation.Status.DELIVERED,
                    created_at__gte=month_ago,
                ).aggregate(total=Sum("quantity_kg"))["total"]
                or 0
            ),
            "ngo_count": Organization.objects.filter(role=Organization.Role.NGO).count(),
            "volunteer_count": Volunteer.objects.count(),
        }
    )


@api_view(["POST"])
def recommendations(request):
    donation = request.data
    ngos = Organization.objects.filter(
        role=Organization.Role.NGO, verified=True
    ).values(
        "id", "name", "address", "latitude", "longitude", "capacity_kg"
    )
    payload = {
        "donation": {
            "latitude": donation.get("latitude"),
            "longitude": donation.get("longitude"),
            "quantity_kg": donation.get("quantity_kg"),
            "pickup_by": donation.get("pickup_by"),
        },
        "ngos": list(ngos),
    }
    try:
        response = requests.post(
            f"{settings.RECOMMENDATION_SERVICE_URL.rstrip('/')}/recommendations",
            json=payload,
            timeout=4,
        )
        response.raise_for_status()
    except requests.RequestException as error:
        return Response(
            {"detail": f"Recommendation service unavailable: {error}"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response(response.json())
