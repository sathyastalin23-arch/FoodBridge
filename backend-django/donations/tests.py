from datetime import timedelta
from unittest.mock import Mock, patch

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Donation, DonationEvent, Organization, Volunteer


class DonationApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.donor = Organization.objects.create(
            name="Juniper & Rye",
            role=Organization.Role.DONOR,
            email="donor@example.org",
            phone="555-0101",
            address="Austin",
            city="Bengaluru",
            latitude=30.25,
            longitude=-97.75,
        )
        self.ngo = Organization.objects.create(
            name="The Good Plate",
            role=Organization.Role.NGO,
            email="ngo@example.org",
            phone="555-0102",
            address="Austin",
            city="Bengaluru",
            latitude=30.26,
            longitude=-97.74,
            capacity_kg=30,
            verified=True,
        )
        self.volunteer = Volunteer.objects.create(
            name="Maya Chen",
            email="maya@example.org",
            phone="555-0103",
        )
        self.donation = Donation.objects.create(
            donor=self.donor,
            title="Lunch bowls",
            food_type="Prepared meals",
            quantity_kg=10,
            servings=24,
            expires_at=timezone.now() + timedelta(hours=8),
            pickup_by=timezone.now() + timedelta(hours=4),
            address="Austin",
            city="Bengaluru",
            latitude=30.25,
            longitude=-97.75,
        )
        DonationEvent.objects.create(
            donation=self.donation,
            status=self.donation.status,
            note="Donation posted",
        )

    def test_assignment_and_delivery_update_tracking_and_volunteer_availability(self):
        response = self.client.post(
            f"/api/donations/{self.donation.id}/assign/",
            {"volunteer_id": self.volunteer.id, "ngo_id": self.ngo.id},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], Donation.Status.RESERVED)
        self.assertEqual(len(response.data["events"]), 2)
        self.volunteer.refresh_from_db()
        self.assertFalse(self.volunteer.is_available)

        picked_up = self.client.post(
            f"/api/donations/{self.donation.id}/update_status/",
            {"status": Donation.Status.PICKED_UP},
            format="json",
        )
        delivered = self.client.post(
            f"/api/donations/{self.donation.id}/update_status/",
            {"status": Donation.Status.DELIVERED},
            format="json",
        )

        self.assertEqual(picked_up.status_code, 200)
        self.assertEqual(delivered.status_code, 200)
        self.assertEqual(delivered.data["status"], Donation.Status.DELIVERED)
        self.assertEqual(len(delivered.data["events"]), 4)
        self.volunteer.refresh_from_db()
        self.assertTrue(self.volunteer.is_available)

    def test_rejects_pickup_deadline_after_expiry(self):
        response = self.client.post(
            "/api/donations/",
            {
                "donor": self.donor.id,
                "title": "Too late",
                "food_type": "Produce",
                "quantity_kg": 3,
                "servings": 6,
                "expires_at": (timezone.now() + timedelta(hours=1)).isoformat(),
                "pickup_by": (timezone.now() + timedelta(hours=2)).isoformat(),
                "address": "Austin",
                "city": "Bengaluru",
                "latitude": 30.25,
                "longitude": -97.75,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("pickup_by", response.data)

    def test_donation_response_includes_its_city_for_location_discovery(self):
        response = self.client.get(f"/api/donations/{self.donation.id}/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["city"], "Bengaluru")

    def test_assignment_rejects_ngos_without_enough_capacity(self):
        self.ngo.capacity_kg = 5
        self.ngo.save(update_fields=["capacity_kg"])

        response = self.client.post(
            f"/api/donations/{self.donation.id}/assign/",
            {"volunteer_id": self.volunteer.id, "ngo_id": self.ngo.id},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("capacity", response.data["detail"])
        self.volunteer.refresh_from_db()
        self.assertTrue(self.volunteer.is_available)

    def test_monthly_summary_counts_only_recent_delivered_donations(self):
        self.donation.status = Donation.Status.DELIVERED
        self.donation.save(update_fields=["status"])

        old_delivered = Donation.objects.create(
            donor=self.donor,
            title="Old delivery",
            food_type="Produce",
            quantity_kg=40,
            servings=80,
            expires_at=timezone.now() + timedelta(days=60),
            pickup_by=timezone.now() + timedelta(days=59),
            address="Austin",
            city="Bengaluru",
            latitude=30.25,
            longitude=-97.75,
            status=Donation.Status.DELIVERED,
        )
        Donation.objects.filter(pk=old_delivered.pk).update(
            created_at=timezone.now() - timedelta(days=31)
        )

        response = self.client.get("/api/summary/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["monthly_food_kg"], 10.0)

    @patch("donations.views.requests.post")
    def test_recommendations_forward_donation_and_verified_ngos(self, post):
        response_stub = Mock()
        response_stub.json.return_value = {"recommendations": [{"id": self.ngo.id}]}
        post.return_value = response_stub

        response = self.client.post(
            "/api/recommendations/",
            {
                "latitude": 30.25,
                "longitude": -97.75,
                "quantity_kg": 10,
                "pickup_by": (timezone.now() + timedelta(hours=4)).isoformat(),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["recommendations"][0]["id"], self.ngo.id)
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["donation"]["quantity_kg"], 10)
        self.assertEqual([ngo["id"] for ngo in payload["ngos"]], [self.ngo.id])
