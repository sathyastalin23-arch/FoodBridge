from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from donations.models import Donation, DonationEvent, Organization, Volunteer


class Command(BaseCommand):
    help = "Create sample Bengaluru organizations, volunteers, and donations."

    def handle(self, *args, **options):
        restaurants = [
            {
                "name": "Juniper & Rye",
                "email": "hello@juniperrye.com",
                "phone": "+91 80 5550 0182",
                "address": "Indiranagar, Bengaluru",
                "city": "Bengaluru",
                "latitude": 12.9784,
                "longitude": 77.6408,
            },
            {
                "name": "Kindred Kitchen",
                "email": "hi@kindredkitchen.com",
                "phone": "+91 80 5550 0199",
                "address": "Malleshwaram, Bengaluru",
                "city": "Bengaluru",
                "latitude": 13.0035,
                "longitude": 77.5705,
            },
        ]
        ngos = [
            {
                "name": "The Good Plate Foundation",
                "email": "team@goodplate.org",
                "phone": "+91 80 5550 0104",
                "address": "Basavanagudi, Bengaluru",
                "city": "Bengaluru",
                "latitude": 12.9435,
                "longitude": 77.5681,
                "capacity_kg": 75,
            },
            {
                "name": "Bengaluru Food Share",
                "email": "hello@ctfoodshare.org",
                "phone": "+91 80 5550 0143",
                "address": "Koramangala, Bengaluru",
                "city": "Bengaluru",
                "latitude": 12.9352,
                "longitude": 77.6245,
                "capacity_kg": 120,
            },
        ]
        donor_records = [
            Organization.objects.update_or_create(
                email=item["email"], defaults={**item, "role": Organization.Role.DONOR}
            )[0]
            for item in restaurants
        ]
        ngo_records = [
            Organization.objects.update_or_create(
                email=item["email"],
                defaults={
                    **item,
                    "role": Organization.Role.NGO,
                    "verified": True,
                },
            )[0]
            for item in ngos
        ]
        volunteers = [
            Volunteer.objects.update_or_create(
                email=item["email"], defaults=item
            )[0]
            for item in [
                {
                    "name": "Maya Rao",
                    "phone": "+91 90000 00131",
                    "email": "maya@example.org",
                    "is_available": False,
                },
                {"name": "Arjun Rao", "phone": "+91 90000 00127", "email": "arjun@example.org"},
            ]
        ]
        now = timezone.now()
        samples = [
            {
                "donor": donor_records[0],
                "title": "Fresh lunch bowls",
                "food_type": "Prepared meals",
                "quantity_kg": 18,
                "servings": 52,
                "expires_at": now + timedelta(hours=8),
                "pickup_by": now + timedelta(hours=4),
                "status": Donation.Status.AVAILABLE,
            },
            {
                "donor": donor_records[1],
                "title": "Bakery end-of-day box",
                "food_type": "Bakery",
                "quantity_kg": 9,
                "servings": 30,
                "expires_at": now + timedelta(hours=10),
                "pickup_by": now + timedelta(hours=5),
                "status": Donation.Status.RESERVED,
                "volunteer": volunteers[0],
            },
            {
                "donor": donor_records[0],
                "title": "Seasonal produce crate",
                "food_type": "Produce",
                "quantity_kg": 24,
                "servings": 40,
                "expires_at": now + timedelta(days=1),
                "pickup_by": now + timedelta(hours=11),
                "status": Donation.Status.DELIVERED,
                "assigned_ngo": ngo_records[0],
            },
            {
                "donor": donor_records[1],
                "title": "Vegetarian dinner trays",
                "food_type": "Prepared meals",
                "quantity_kg": 14,
                "servings": 36,
                "expires_at": now + timedelta(hours=9),
                "pickup_by": now + timedelta(hours=6),
                "status": Donation.Status.AVAILABLE,
            },
        ]
        for sample in samples:
            donor = sample["donor"]
            defaults = {
                **sample,
                "address": donor.address,
                "city": donor.city,
                "latitude": donor.latitude,
                "longitude": donor.longitude,
            }
            donation, created = Donation.objects.update_or_create(
                title=sample["title"], donor=donor, defaults=defaults
            )
            if created:
                DonationEvent.objects.create(
                    donation=donation,
                    status=donation.status,
                    note="Sample donation added",
                )
        self.stdout.write(self.style.SUCCESS("FoodBridge demo data is ready."))
